import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { isAdmin, getAuthUser } from '@/lib/auth';
import { consumeAttempt } from '@/lib/rateLimit';
import { sendPasswordResetEmail } from '@/lib/mail';
import {
  PASSWORD_RESET_TTL_MINUTES,
  SITE_INTRO_URL,
  buildPasswordResetUrl,
  canAdminSendPasswordReset,
  generatePasswordResetToken,
} from '@/lib/passwordReset';
import { logApiAction, logApiError } from '@/lib/telegramLogger';

const TARGET_RESET_LIMIT = { max: 3, lockMs: 15 * 60 * 1000 };
const ADMIN_RESET_LIMIT = { max: 20, lockMs: 15 * 60 * 1000 };

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin(request))) {
      return NextResponse.json({ error: 'Không có quyền truy cập' }, { status: 403 });
    }

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID người dùng không hợp lệ' }, { status: 400 });
    }

    if (!process.env.EMAIL_USER?.trim() || !process.env.EMAIL_PASS?.trim()) {
      return NextResponse.json(
        { error: 'Hệ thống chưa cấu hình email gửi đi (EMAIL_USER / EMAIL_PASS).' },
        { status: 500 }
      );
    }

    await connectDB();
    const adminUser = await getAuthUser(request);
    const targetUser = await User.findById(id).select(
      'email role name isVerified +passwordResetTokenHash +passwordResetExpiresAt'
    );

    if (!targetUser) {
      return NextResponse.json({ error: 'Không tìm thấy người dùng' }, { status: 404 });
    }

    const policyCheck = canAdminSendPasswordReset(
      adminUser,
      {
        id: targetUser._id.toString(),
        email: targetUser.email,
        role: targetUser.role,
        isVerified: Boolean(targetUser.isVerified),
      },
      {
        rootAdminEmail: process.env.ADMIN_USERNAME,
        testUserEmail: process.env.TEST_USERNAME,
      }
    );
    if (!policyCheck.allowed) {
      return NextResponse.json({ error: policyCheck.error }, { status: 400 });
    }

    const [targetAttempt, adminAttempt] = await Promise.all([
      consumeAttempt(`pwd-reset-send:${id}`, TARGET_RESET_LIMIT),
      consumeAttempt(`pwd-reset-admin:${adminUser!.id}`, ADMIN_RESET_LIMIT),
    ]);
    if (!targetAttempt.allowed) {
      return NextResponse.json(
        {
          error: `Đã gửi tối đa số lần cho tài khoản này. Hãy thử lại sau ${targetAttempt.retryAfterMinutes} phút.`,
        },
        { status: 429 }
      );
    }
    if (!adminAttempt.allowed) {
      return NextResponse.json(
        {
          error: `Bạn đã gửi quá nhiều yêu cầu đặt lại mật khẩu. Hãy thử lại sau ${adminAttempt.retryAfterMinutes} phút.`,
        },
        { status: 429 }
      );
    }

    const previousHash = targetUser.passwordResetTokenHash;
    const previousExpiresAt = targetUser.passwordResetExpiresAt;

    const { rawToken, tokenHash, expiresAt } = generatePasswordResetToken();
    const resetUrl = buildPasswordResetUrl(rawToken);

    await User.updateOne(
      { _id: targetUser._id },
      {
        $set: {
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: expiresAt,
        },
      }
    );

    try {
      await sendPasswordResetEmail({
        email: targetUser.email,
        name: targetUser.name,
        resetUrl,
        expiresMinutes: PASSWORD_RESET_TTL_MINUTES,
        introUrl: SITE_INTRO_URL,
      });
    } catch (mailError) {
      // Hoàn tác token vừa lưu nếu gửi mail thất bại để không ghi đè liên kết hợp lệ trước đó
      if (previousHash && previousExpiresAt) {
        await User.updateOne(
          { _id: targetUser._id, passwordResetTokenHash: tokenHash },
          {
            $set: {
              passwordResetTokenHash: previousHash,
              passwordResetExpiresAt: previousExpiresAt,
            },
          }
        ).catch(() => {});
      } else {
        await User.updateOne(
          { _id: targetUser._id, passwordResetTokenHash: tokenHash },
          {
            $unset: {
              passwordResetTokenHash: 1,
              passwordResetExpiresAt: 1,
            },
          }
        ).catch(() => {});
      }

      void logApiError({
        module: '[POST] /api/admin/users/[id]/reset-password (Send Mail)',
        error: mailError,
        request,
        metadata: { targetUserId: id, email: targetUser.email },
        statusCode: 500,
      });
      return NextResponse.json(
        { error: 'Chưa gửi được email đặt lại mật khẩu. Hãy thử lại sau.' },
        { status: 500 }
      );
    }

    void logApiAction({
      module: 'Quản trị người dùng (Admin)',
      action: 'Gửi email đặt lại mật khẩu',
      request,
      user: adminUser,
      details: {
        'ID người dùng': id,
        'Email': targetUser.email,
        'Hiệu lực': `${PASSWORD_RESET_TTL_MINUTES} phút`,
      },
      level: 'warn',
    });

    return NextResponse.json({
      message: `Đã gửi email đặt lại mật khẩu đến ${targetUser.email}.`,
    });
  } catch (error) {
    console.error('Lỗi gửi email đặt lại mật khẩu:', error);
    void logApiError({
      module: '[POST] /api/admin/users/[id]/reset-password',
      error,
      request,
      statusCode: 500,
    });
    return NextResponse.json(
      { error: 'Không thể gửi email đặt lại mật khẩu.' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { isAdmin, getAuthUser } from '@/lib/auth';
import { consumeAttempt } from '@/lib/rateLimit';
import { invalidateApiCache } from '@/lib/api-cache';
import { sendPasswordResetEmail } from '@/lib/mail';
import {
  PASSWORD_RESET_TTL_MINUTES,
  SITE_INTRO_URL,
  buildPasswordResetUrl,
  canAdminSendPasswordReset,
  generatePasswordResetToken,
  getPasswordResetStatusInfo,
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
      return NextResponse.json({ error: 'Bạn không có quyền gửi liên kết đặt lại mật khẩu.' }, { status: 403 });
    }

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Tài khoản đã chọn không hợp lệ.' }, { status: 400 });
    }

    if (!process.env.EMAIL_USER?.trim() || !process.env.EMAIL_PASS?.trim()) {
      return NextResponse.json(
        { error: 'Chưa thể gửi liên kết vì hệ thống chưa được cấu hình để gửi email.' },
        { status: 500 }
      );
    }

    await connectDB();
    const adminUser = await getAuthUser(request);
    const targetUser = await User.findById(id).select(
      'email role name isVerified passwordResetSentAt passwordResetCompletedAt passwordChangedAt +passwordResetTokenHash +passwordResetExpiresAt'
    );

    if (!targetUser) {
      return NextResponse.json({ error: 'Không tìm thấy tài khoản. Hãy tải lại danh sách người dùng.' }, { status: 404 });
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
          error: `Tài khoản này đã đạt giới hạn nhận liên kết. Hãy thử lại sau ${targetAttempt.retryAfterMinutes} phút.`,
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
    const previousSentAt = targetUser.passwordResetSentAt;
    const previousCompletedAt = targetUser.passwordResetCompletedAt;

    const sentAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    const { rawToken, tokenHash, expiresAt } = generatePasswordResetToken(sentAt.getTime());
    const resetUrl = buildPasswordResetUrl(rawToken);

    await User.updateOne(
      { _id: targetUser._id },
      {
        $set: {
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: expiresAt,
          passwordResetSentAt: sentAt,
        },
        $unset: {
          passwordResetCompletedAt: 1,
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
      // Hoàn tác token và mốc gửi/hoàn thành trước đó nếu gửi mail thất bại
      const rollbackSet: Record<string, Date | string> = {};
      const rollbackUnset: Record<string, 1> = {};

      if (previousHash && previousExpiresAt) {
        rollbackSet.passwordResetTokenHash = previousHash;
        rollbackSet.passwordResetExpiresAt = previousExpiresAt;
      } else {
        rollbackUnset.passwordResetTokenHash = 1;
        rollbackUnset.passwordResetExpiresAt = 1;
      }
      if (previousSentAt) {
        rollbackSet.passwordResetSentAt = previousSentAt;
      } else {
        rollbackUnset.passwordResetSentAt = 1;
      }
      if (previousCompletedAt) {
        rollbackSet.passwordResetCompletedAt = previousCompletedAt;
      } else {
        rollbackUnset.passwordResetCompletedAt = 1;
      }

      const rollbackUpdate: {
        $set?: Record<string, Date | string>;
        $unset?: Record<string, 1>;
      } = {};
      if (Object.keys(rollbackSet).length > 0) rollbackUpdate.$set = rollbackSet;
      if (Object.keys(rollbackUnset).length > 0) rollbackUpdate.$unset = rollbackUnset;

      await User.updateOne(
        { _id: targetUser._id, passwordResetTokenHash: tokenHash },
        rollbackUpdate
      ).catch(() => {});

      void logApiError({
        module: '[POST] /api/admin/users/[id]/reset-password (Send Mail)',
        error: mailError,
        request,
        metadata: { targetUserId: id, email: targetUser.email },
        statusCode: 500,
      });
      return NextResponse.json(
        { error: 'Chưa gửi được liên kết. Hãy thử lại sau.' },
        { status: 500 }
      );
    }

    await invalidateApiCache('admin:users');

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
      message: `Đã gửi liên kết đặt lại mật khẩu đến ${targetUser.email}.`,
      passwordReset: getPasswordResetStatusInfo({
        passwordResetSentAt: sentAt,
        passwordResetExpiresAt: expiresAt,
        passwordResetCompletedAt: null,
        passwordChangedAt: targetUser.passwordChangedAt,
        hasActiveToken: true,
      }),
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
      { error: 'Chưa gửi được liên kết. Hãy thử lại sau.' },
      { status: 500 }
    );
  }
}

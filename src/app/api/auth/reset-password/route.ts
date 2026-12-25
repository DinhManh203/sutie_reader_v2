import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { resetPasswordSchema } from '@/lib/validations';
import { hashPassword } from '@/lib/password';
import { hashPasswordResetToken } from '@/lib/passwordReset';
import { getClientIp } from '@/lib/clientIp';
import { consumeAttempt, resetAttempts } from '@/lib/rateLimit';
import { clearUserCache } from '@/lib/server-auth';
import { invalidateApiCache } from '@/lib/api-cache';
import { logApiAction, logApiError } from '@/lib/telegramLogger';

const CONFIRM_RESET_LIMIT = { max: 10, lockMs: 15 * 60 * 1000 };
const INVALID_TOKEN_MESSAGE =
  'Liên kết này không còn dùng được. Hãy mở email mới nhất hoặc liên hệ quản trị viên để nhận liên kết mới.';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request.headers);
    const attempt = await consumeAttempt(`pwd-reset-confirm:${ip}`, CONFIRM_RESET_LIMIT);
    if (!attempt.allowed) {
      return NextResponse.json(
        { error: `Bạn đã thử quá nhiều lần. Hãy thử lại sau ${attempt.retryAfterMinutes} phút.` },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Không đọc được yêu cầu. Hãy tải lại trang và thử lại.' }, { status: 400 });
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Không đọc được yêu cầu. Hãy tải lại trang và thử lại.' }, { status: 400 });
    }

    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Dữ liệu không hợp lệ.' },
        { status: 400 }
      );
    }

    await connectDB();
    const tokenHash = hashPasswordResetToken(parsed.data.token.trim());
    const now = new Date();

    const candidate = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: now },
    })
      .select('email name role')
      .lean<{ _id: unknown; email: string; name?: string; role: 'guest' | 'user' | 'admin' } | null>();

    if (!candidate) {
      return NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
    }

    const rootAdminEmail = (process.env.ADMIN_USERNAME || '').toLowerCase().trim();
    const testUserEmail = (process.env.TEST_USERNAME || '').toLowerCase().trim();
    const normalizedEmail = candidate.email.toLowerCase().trim();
    if (
      (rootAdminEmail && normalizedEmail === rootAdminEmail) ||
      (testUserEmail && normalizedEmail === testUserEmail)
    ) {
      return NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
    }

    const hashedPassword = await hashPassword(parsed.data.password, 12);
    const changedAt = new Date(Math.floor(Date.now() / 1000) * 1000);

    // Tiêu thụ token nguyên tử để chống dùng lại cùng một liên kết trong hai request song song
    const updated = await User.findOneAndUpdate(
      {
        _id: candidate._id,
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      },
      {
        $set: {
          password: hashedPassword,
          passwordChangedAt: changedAt,
          passwordResetCompletedAt: changedAt,
        },
        $unset: {
          passwordResetTokenHash: 1,
          passwordResetExpiresAt: 1,
        },
      },
      { returnDocument: 'after' }
    ).select('email name role');

    if (!updated) {
      return NextResponse.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
    }

    const userId = updated._id.toString();
    await Promise.all([
      clearUserCache(userId),
      resetAttempts(`pwd-acct:${normalizedEmail}`),
      invalidateApiCache('admin:users'),
    ]);

    void logApiAction({
      module: 'Xác thực (Auth)',
      action: 'Đặt lại mật khẩu thành công',
      request,
      user: {
        id: userId,
        email: updated.email,
        name: updated.name,
        role: updated.role,
      },
      details: {
        'Email': updated.email,
        'Thu hồi phiên cũ': 'Có (passwordChangedAt)',
      },
      level: 'success',
    });

    return NextResponse.json({
      message: 'Đã đặt lại mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới.',
    });
  } catch (error) {
    console.error('Lỗi đặt lại mật khẩu:', error);
    void logApiError({
      module: '[POST] /api/auth/reset-password',
      error,
      request,
      statusCode: 500,
    });
    return NextResponse.json(
      { error: 'Chưa lưu được mật khẩu mới. Hãy thử lại sau.' },
      { status: 500 }
    );
  }
}

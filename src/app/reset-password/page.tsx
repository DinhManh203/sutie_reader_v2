import type { Metadata } from 'next';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { hashPasswordResetToken, isValidResetTokenFormat } from '@/lib/passwordReset';
import ResetPasswordClient from './ResetPasswordClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Đặt lại mật khẩu – Sutie Reader',
  description: 'Thiết lập mật khẩu mới cho tài khoản Sutie Reader của bạn.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const resolved = await searchParams;
  const rawToken = typeof resolved.token === 'string' ? resolved.token.trim() : '';

  let isValid = false;
  if (isValidResetTokenFormat(rawToken)) {
    try {
      await connectDB();
      const tokenHash = hashPasswordResetToken(rawToken);
      const exists = await User.exists({
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      });
      isValid = Boolean(exists);
    } catch {
      isValid = false;
    }
  }

  return <ResetPasswordClient token={isValid ? rawToken : ''} isValid={isValid} />;
}

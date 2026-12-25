import { createHash, randomBytes } from 'node:crypto';
import type { AuthUserContext, UserRole } from '@/lib/permissions';

export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
export const PASSWORD_RESET_TTL_MINUTES = 30;
export const SITE_INTRO_URL = 'https://project-su.vercel.app/';

const RESET_TOKEN_PATTERN = /^[a-fA-F0-9]{64}$/;

export function hashPasswordResetToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function generatePasswordResetToken(nowMs = Date.now()): {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const rawToken = randomBytes(32).toString('hex');
  return {
    rawToken,
    tokenHash: hashPasswordResetToken(rawToken),
    expiresAt: new Date(nowMs + PASSWORD_RESET_TTL_MS),
  };
}

export function isValidResetTokenFormat(value: unknown): value is string {
  return typeof value === 'string' && RESET_TOKEN_PATTERN.test(value.trim());
}

/**
 * URL gốc dùng trong liên kết đặt lại mật khẩu gửi qua email.
 * Không dùng VERCEL_URL (bản preview bị Deployment Protection chặn) hay localhost
 * để tránh gửi liên kết hỏng vào hộp thư người dùng.
 */
export function getPasswordResetBaseUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  const production = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return `https://${production.replace(/\/+$/, '')}`;

  return SITE_INTRO_URL.replace(/\/+$/, '');
}

export function buildPasswordResetUrl(
  rawToken: string,
  env: Record<string, string | undefined> = process.env
): string {
  const baseUrl = getPasswordResetBaseUrl(env);
  return `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function canAdminSendPasswordReset(
  currentUser: AuthUserContext | null | undefined,
  targetUser: { id?: string; email: string; role: UserRole; isVerified?: boolean },
  options: { rootAdminEmail?: string; testUserEmail?: string } = {}
): { allowed: boolean; error?: string } {
  if (currentUser?.role !== 'admin') {
    return { allowed: false, error: 'Không có quyền truy cập' };
  }

  const targetEmail = (targetUser.email || '').toLowerCase().trim();
  const rootEmail = (options.rootAdminEmail || '').toLowerCase().trim();
  const testEmail = (options.testUserEmail || '').toLowerCase().trim();

  if (
    (currentUser.id && targetUser.id && String(currentUser.id) === String(targetUser.id)) ||
    currentUser.email.toLowerCase().trim() === targetEmail
  ) {
    return { allowed: false, error: 'Không thể gửi đặt lại mật khẩu cho chính tài khoản đang đăng nhập.' };
  }

  if (rootEmail && targetEmail === rootEmail) {
    return { allowed: false, error: 'Mật khẩu tài khoản quản trị viên gốc được quản lý qua cấu hình máy chủ.' };
  }

  if (testEmail && targetEmail === testEmail) {
    return { allowed: false, error: 'Mật khẩu tài khoản kiểm thử được quản lý qua cấu hình máy chủ.' };
  }

  if (targetUser.role !== 'admin' && !targetUser.isVerified) {
    return {
      allowed: false,
      error: 'Tài khoản chưa xác thực email. Người dùng cần hoàn tất xác thực trước khi đặt lại mật khẩu.',
    };
  }

  return { allowed: true };
}

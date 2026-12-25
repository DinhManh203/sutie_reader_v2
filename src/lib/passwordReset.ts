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

export type PasswordResetStatus = 'none' | 'pending' | 'expired' | 'completed';

export interface PasswordResetStatusInfo {
  status: PasswordResetStatus;
  sentAt: string | null;
  expiresAt: string | null;
  completedAt: string | null;
  changedAt: string | null;
}

function toValidDate(value?: Date | string | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Suy ra trạng thái đổi mật khẩu sau khi quản trị viên gửi liên kết reset.
 * Tuyệt đối không trả hay lưu hash token ở đầu ra.
 */
export function getPasswordResetStatusInfo(
  input: {
    passwordResetSentAt?: Date | string | null;
    passwordResetExpiresAt?: Date | string | null;
    passwordResetCompletedAt?: Date | string | null;
    passwordChangedAt?: Date | string | null;
    hasActiveToken?: boolean;
  },
  nowMs = Date.now()
): PasswordResetStatusInfo {
  const sent = toValidDate(input.passwordResetSentAt);
  const expires = toValidDate(input.passwordResetExpiresAt);
  const completed = toValidDate(input.passwordResetCompletedAt);
  const changed = toValidDate(input.passwordChangedAt);

  let status: PasswordResetStatus = 'none';
  if (completed && (!sent || completed.getTime() >= sent.getTime())) {
    status = 'completed';
  } else if (input.hasActiveToken && expires && expires.getTime() > nowMs) {
    status = 'pending';
  } else if (sent && changed && changed.getTime() >= sent.getTime()) {
    status = 'completed';
  } else if (sent || (expires && expires.getTime() <= nowMs)) {
    status = 'expired';
  }

  return {
    status,
    sentAt: sent ? sent.toISOString() : null,
    expiresAt: expires ? expires.toISOString() : null,
    completedAt: completed ? completed.toISOString() : null,
    changedAt: changed ? changed.toISOString() : null,
  };
}

export function isValidResetTokenFormat(value: unknown): value is string {
  return typeof value === 'string' && RESET_TOKEN_PATTERN.test(value.trim());
}

function normalizePublicHttpsBaseUrl(raw?: string): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '[::1]' ||
      host === '::1' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local')
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * URL gốc dùng trong liên kết đặt lại mật khẩu gửi qua email.
 * Chỉ chấp nhận URL https công khai (bỏ qua localhost/127.0.0.1/0.0.0.0/http và VERCEL_URL preview)
 * để không bao giờ gửi liên kết hỏng vào hộp thư người dùng kể cả khi env đặt nhầm localhost.
 */
export function getPasswordResetBaseUrl(
  env: Record<string, string | undefined> = process.env
): string {
  return (
    normalizePublicHttpsBaseUrl(env.NEXT_PUBLIC_SITE_URL) ||
    normalizePublicHttpsBaseUrl(env.VERCEL_PROJECT_PRODUCTION_URL) ||
    SITE_INTRO_URL.replace(/\/+$/, '')
  );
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
    return { allowed: false, error: 'Bạn không thể gửi liên kết đặt lại mật khẩu cho chính mình.' };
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
      error: 'Người dùng cần xác thực email trước khi nhận liên kết.',
    };
  }

  return { allowed: true };
}

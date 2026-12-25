import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PASSWORD_RESET_TTL_MS,
  SITE_INTRO_URL,
  buildPasswordResetUrl,
  canAdminSendPasswordReset,
  escapeHtml,
  generatePasswordResetToken,
  getPasswordResetBaseUrl,
  getPasswordResetStatusInfo,
  hashPasswordResetToken,
  isValidResetTokenFormat,
} from './passwordReset';
import { resetPasswordSchema } from './validations';

describe('passwordReset — sinh token, URL, thoát HTML và phân quyền quản trị', () => {
  it('sinh token 64 ký tự hex ngẫu nhiên, lưu hash SHA-256 và hết hạn sau 30 phút', () => {
    const now = 1_700_000_000_000;
    const first = generatePasswordResetToken(now);
    const second = generatePasswordResetToken(now);

    assert.equal(isValidResetTokenFormat(first.rawToken), true);
    assert.equal(first.rawToken.length, 64);
    assert.notEqual(first.rawToken, second.rawToken);
    assert.notEqual(first.tokenHash, first.rawToken);
    assert.equal(first.tokenHash, hashPasswordResetToken(first.rawToken));
    assert.equal(first.expiresAt.getTime(), now + PASSWORD_RESET_TTL_MS);
  });

  it('từ chối định dạng token không hợp lệ', () => {
    assert.equal(isValidResetTokenFormat(''), false);
    assert.equal(isValidResetTokenFormat('abc123'), false);
    assert.equal(isValidResetTokenFormat('g'.repeat(64)), false);
    assert.equal(isValidResetTokenFormat(null), false);
    assert.equal(isValidResetTokenFormat('a'.repeat(64)), true);
  });

  it('ưu tiên domain https công khai và loại bỏ localhost / http / VERCEL_URL preview', () => {
    assert.equal(SITE_INTRO_URL, 'https://project-su.vercel.app/');
    assert.equal(
      getPasswordResetBaseUrl({ NEXT_PUBLIC_SITE_URL: 'https://reader.example.com/' }),
      'https://reader.example.com'
    );
    assert.equal(
      getPasswordResetBaseUrl({ NEXT_PUBLIC_SITE_URL: 'https://reader.example.com/subpath' }),
      'https://reader.example.com'
    );
    assert.equal(
      getPasswordResetBaseUrl({
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
        VERCEL_PROJECT_PRODUCTION_URL: 'project-su.vercel.app',
      }),
      'https://project-su.vercel.app'
    );
    assert.equal(
      getPasswordResetBaseUrl({ NEXT_PUBLIC_SITE_URL: 'https://localhost:3000' }),
      'https://project-su.vercel.app'
    );
    assert.equal(
      getPasswordResetBaseUrl({ NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3000' }),
      'https://project-su.vercel.app'
    );
    assert.equal(
      getPasswordResetBaseUrl({ NEXT_PUBLIC_SITE_URL: 'http://[::1]:3000' }),
      'https://project-su.vercel.app'
    );
    assert.equal(
      getPasswordResetBaseUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'project-su.vercel.app' }),
      'https://project-su.vercel.app'
    );
    assert.equal(
      getPasswordResetBaseUrl({ VERCEL_URL: 'sutie-preview-123.vercel.app' }),
      'https://project-su.vercel.app'
    );
    assert.equal(getPasswordResetBaseUrl({}), 'https://project-su.vercel.app');

    const { rawToken } = generatePasswordResetToken();
    const url = buildPasswordResetUrl(rawToken, { NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' });
    assert.equal(url, `https://project-su.vercel.app/reset-password?token=${rawToken}`);
  });

  it('thoát ký tự HTML nguy hiểm trước khi chèn vào email', () => {
    assert.equal(
      escapeHtml(`<img src=x onerror="alert('xss')">&`),
      '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;'
    );
  });

  it('chặn gửi đặt lại mật khẩu cho non-admin, chính mình, tài khoản gốc/test và tài khoản chưa xác thực', () => {
    const admin = { id: 'admin-1', email: 'admin2@gmail.com', role: 'admin' as const };
    const options = { rootAdminEmail: 'root@gmail.com', testUserEmail: 'test@gmail.com' };

    assert.equal(
      canAdminSendPasswordReset(
        { id: 'u-1', email: 'u@gmail.com', role: 'user' },
        { id: 'u-2', email: 'target@gmail.com', role: 'guest', isVerified: true },
        options
      ).allowed,
      false
    );
    assert.equal(
      canAdminSendPasswordReset(admin, { id: 'admin-1', email: 'admin2@gmail.com', role: 'admin', isVerified: true }, options).allowed,
      false
    );
    assert.equal(
      canAdminSendPasswordReset(admin, { id: 'root-1', email: 'ROOT@gmail.com', role: 'admin', isVerified: true }, options).allowed,
      false
    );
    assert.equal(
      canAdminSendPasswordReset(admin, { id: 'test-1', email: 'test@gmail.com', role: 'guest', isVerified: true }, options).allowed,
      false
    );
    assert.equal(
      canAdminSendPasswordReset(admin, { id: 'u-3', email: 'new@gmail.com', role: 'guest', isVerified: false }, options).allowed,
      false
    );
    assert.equal(
      canAdminSendPasswordReset(admin, { id: 'u-4', email: 'ok@gmail.com', role: 'guest', isVerified: true }, options).allowed,
      true
    );
    assert.equal(
      canAdminSendPasswordReset(admin, { id: 'admin-2', email: 'co-admin@gmail.com', role: 'admin', isVerified: false }, options).allowed,
      true
    );
  });

  it('resetPasswordSchema kiểm tra đúng token và độ dài mật khẩu (6–72 ký tự)', () => {
    const validToken = 'a'.repeat(64);
    assert.equal(resetPasswordSchema.safeParse({ token: validToken, password: 'secret' }).success, true);
    assert.equal(resetPasswordSchema.safeParse({ token: 'bad', password: 'secret' }).success, false);
    assert.equal(resetPasswordSchema.safeParse({ token: validToken, password: '123' }).success, false);
    assert.equal(resetPasswordSchema.safeParse({ token: validToken, password: 'x'.repeat(73) }).success, false);
  });

  it('getPasswordResetStatusInfo suy ra đúng 4 trạng thái none, pending, expired, completed', () => {
    const now = Date.UTC(2026, 11, 25, 9, 0, 0);
    const sentAt = new Date(now - 5 * 60 * 1000);
    const futureExpiry = new Date(now + 25 * 60 * 1000);
    const pastExpiry = new Date(now - 1 * 60 * 1000);
    const completedAt = new Date(now - 2 * 60 * 1000);

    assert.equal(getPasswordResetStatusInfo({}, now).status, 'none');

    assert.equal(
      getPasswordResetStatusInfo(
        { passwordResetSentAt: sentAt, passwordResetExpiresAt: futureExpiry, hasActiveToken: true },
        now
      ).status,
      'pending'
    );

    // Gửi liên kết mới trong cùng giây sau khi từng đổi mật khẩu vẫn phải là pending
    assert.equal(
      getPasswordResetStatusInfo(
        {
          passwordResetSentAt: sentAt,
          passwordResetExpiresAt: futureExpiry,
          passwordChangedAt: sentAt,
          hasActiveToken: true,
        },
        now
      ).status,
      'pending'
    );

    assert.equal(
      getPasswordResetStatusInfo(
        { passwordResetSentAt: sentAt, passwordResetExpiresAt: pastExpiry, hasActiveToken: true },
        now
      ).status,
      'expired'
    );

    assert.equal(
      getPasswordResetStatusInfo(
        {
          passwordResetSentAt: sentAt,
          passwordResetCompletedAt: completedAt,
          passwordChangedAt: completedAt,
          hasActiveToken: false,
        },
        now
      ).status,
      'completed'
    );

    // Tương thích dữ liệu cũ chưa có passwordResetCompletedAt
    assert.equal(
      getPasswordResetStatusInfo(
        {
          passwordResetSentAt: sentAt,
          passwordChangedAt: completedAt,
          hasActiveToken: false,
        },
        now
      ).status,
      'completed'
    );
  });
});

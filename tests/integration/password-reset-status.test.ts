/**
 * Kiểm thử tích hợp: theo dõi người dùng đã đổi mật khẩu sau khi nhận email hay chưa.
 * Luồng thật: quản trị viên gửi liên kết -> GET /api/admin/users -> người dùng đặt mật khẩu mới.
 *
 * Chạy: MONGODB_TEST_URI=mongodb://127.0.0.1:27017/sutie_test npm run test:integration
 */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { NextRequest } from 'next/server';
import { SignJWT } from 'jose';

const BASE_URI = process.env.MONGODB_TEST_URI;
const skip = BASE_URI ? false : 'MONGODB_TEST_URI chưa được đặt';
const JWT_SECRET = 'pwd-status-secret-pwd-status-secret-1234';

function withDbSuffix(uri: string, suffix: string): string {
  const url = new URL(uri);
  const name = url.pathname.replace(/^\//, '') || 'sutie_test';
  url.pathname = `/${name}${suffix}`;
  return url.toString();
}

interface ListedUser {
  email: string;
  passwordReset: { status: string; sentAt: string | null; completedAt: string | null };
  passwordResetTokenHash?: string;
}

type MailProto = { sendMail: (opts: { text?: string }) => Promise<unknown> };

describe('Tích hợp: trạng thái đổi mật khẩu sau khi gửi email', { skip }, () => {
  let mongoose: typeof import('mongoose').default;
  let adminCookie = '';
  let targetId = '';
  const targetEmail = 'pwd-target@gmail.com';
  const sentTexts: string[] = [];
  const restore: Array<() => void> = [];

  before(async () => {
    process.env.MONGODB_URI = withDbSuffix(BASE_URI!, '_pwdstatus');
    process.env.JWT_SECRET = JWT_SECRET;
    process.env.EMAIL_USER = 'sender@gmail.com';
    process.env.EMAIL_PASS = 'integration-mail-pass';
    delete process.env.REDIS_URL;
    delete process.env.UNLOCK_PIN;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.ADMIN_USERNAME;
    delete process.env.TEST_USERNAME;

    const require = createRequire(import.meta.url);
    const cjsNodemailer = require('nodemailer') as typeof import('nodemailer').default;
    const esmNodemailer = (await import('nodemailer')).default;
    const stubbed = new Set<MailProto>();
    for (const nm of [cjsNodemailer, esmNodemailer]) {
      const proto = Object.getPrototypeOf(nm.createTransport({ service: 'gmail' })) as MailProto;
      if (stubbed.has(proto)) continue;
      stubbed.add(proto);
      const original = proto.sendMail;
      proto.sendMail = async (opts) => {
        sentTexts.push(opts.text ?? '');
        return { messageId: 'mock-msg-id' };
      };
      restore.push(() => {
        proto.sendMail = original;
      });
    }

    mongoose = (await import('mongoose')).default;
    const { connectDB } = await import('@/lib/db');
    await connectDB();
    await mongoose.connection.dropDatabase();

    const { User } = await import('@/models/User');
    const { RateLimit } = await import('@/models/RateLimit');
    await Promise.all([User.init(), RateLimit.init()]);

    const admin = await User.create({
      email: 'pwd-admin@gmail.com',
      password: 'x'.repeat(12),
      name: 'Admin',
      role: 'admin',
      isVerified: true,
    });
    const target = await User.create({
      email: targetEmail,
      password: 'x'.repeat(12),
      name: 'Target',
      role: 'guest',
      isVerified: true,
    });
    targetId = String(target._id);

    const token = await new SignJWT({
      id: String(admin._id),
      email: admin.email,
      name: admin.name,
      role: admin.role,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(JWT_SECRET));
    adminCookie = `token=${token}`;
  });

  after(async () => {
    for (const undo of restore) undo();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  async function listTarget(): Promise<ListedUser> {
    const { GET } = await import('@/app/api/admin/users/route');
    const res = await GET(
      new NextRequest('http://localhost:3000/api/admin/users', { headers: { cookie: adminCookie } })
    );
    assert.equal(res.status, 200);
    const users = (await res.json()) as ListedUser[];
    const found = users.find((u) => u.email === targetEmail);
    assert.ok(found);
    assert.equal(found.passwordResetTokenHash, undefined, 'không được lộ hash token');
    return found;
  }

  async function sendResetMail(): Promise<string> {
    const { POST } = await import('@/app/api/admin/users/[id]/reset-password/route');
    const res = await POST(
      new NextRequest(`http://localhost:3000/api/admin/users/${targetId}/reset-password`, {
        method: 'POST',
        headers: { cookie: adminCookie },
      }),
      { params: Promise.resolve({ id: targetId }) }
    );
    assert.equal(res.status, 200);
    const match = /reset-password\?token=([^\s]+)/.exec(sentTexts.at(-1) ?? '');
    assert.ok(match, 'email phải chứa liên kết đặt lại mật khẩu');
    return decodeURIComponent(match[1]);
  }

  it('none -> pending -> expired -> pending -> completed', async () => {
    assert.equal((await listTarget()).passwordReset.status, 'none');

    await sendResetMail();
    const pending = await listTarget();
    assert.equal(pending.passwordReset.status, 'pending');
    assert.ok(pending.passwordReset.sentAt);
    assert.equal(pending.passwordReset.completedAt, null);

    const { User } = await import('@/models/User');
    const { invalidateApiCache } = await import('@/lib/api-cache');
    await User.updateOne({ _id: targetId }, { $set: { passwordResetExpiresAt: new Date(Date.now() - 1000) } });
    await invalidateApiCache('admin:users');
    assert.equal((await listTarget()).passwordReset.status, 'expired');

    const rawToken = await sendResetMail();
    assert.equal((await listTarget()).passwordReset.status, 'pending');

    const { POST } = await import('@/app/api/auth/reset-password/route');
    const res = await POST(
      new NextRequest('http://localhost:3000/api/auth/reset-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.55.0.1' },
        body: JSON.stringify({ token: rawToken, password: 'NewSecret123' }),
      })
    );
    assert.equal(res.status, 200);

    const completed = await listTarget();
    assert.equal(completed.passwordReset.status, 'completed');
    assert.ok(completed.passwordReset.completedAt);
  });
});

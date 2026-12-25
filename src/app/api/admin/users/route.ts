import { isAdmin } from '@/lib/auth';
import { NextRequest, NextResponse, after } from 'next/server';

import { connectDB } from '@/lib/db';
import { cleanupExpiredUnverifiedUsers } from '@/lib/unverifiedUserCleanup';
import { User } from '@/models/User';
import { getApiCache, setApiCache } from '@/lib/api-cache';
import { getPasswordResetStatusInfo } from '@/lib/passwordReset';
import { logApiError } from '@/lib/telegramLogger';

export const dynamic = 'force-dynamic';

const ADMIN_USERS_CACHE_KEY = 'admin:users';
const ADMIN_USERS_CACHE_TTL = 30_000;

interface CachedAdminUserRecord {
  [key: string]: unknown;
  passwordResetSentAt?: string | Date | null;
  passwordResetExpiresAt?: string | Date | null;
  passwordResetCompletedAt?: string | Date | null;
  passwordChangedAt?: string | Date | null;
  hasActiveResetToken?: boolean;
}

function attachPasswordResetStatus(records: CachedAdminUserRecord[]) {
  const nowMs = Date.now();
  return records.map((record) => {
    const {
      passwordResetExpiresAt,
      hasActiveResetToken,
      ...publicRecord
    } = record;
    return {
      ...publicRecord,
      passwordReset: getPasswordResetStatusInfo(
        {
          passwordResetSentAt: record.passwordResetSentAt,
          passwordResetExpiresAt,
          passwordResetCompletedAt: record.passwordResetCompletedAt,
          passwordChangedAt: record.passwordChangedAt,
          hasActiveToken: Boolean(hasActiveResetToken),
        },
        nowMs
      ),
    };
  });
}

export async function GET(request: NextRequest) {
  try {
    if (!(await isAdmin(request))) {
      return NextResponse.json({ error: 'Không có quyền truy cập' }, { status: 403 });
    }

    const cached = await getApiCache<CachedAdminUserRecord[]>(ADMIN_USERS_CACHE_KEY);
    if (cached && Array.isArray(cached)) {
      return NextResponse.json(attachPasswordResetStatus(cached), {
        headers: {
          'Cache-Control': 'private, no-cache, stale-while-revalidate=30',
          'X-Sutie-Cache': 'HIT',
        },
      });
    }

    await connectDB();

    // Chạy dọn dẹp tài khoản rác trong background qua after(), không làm chậm phản hồi cho client
    try {
      after(async () => {
        try {
          await cleanupExpiredUnverifiedUsers('login');
        } catch (cleanupError) {
          console.error('Lỗi dọn tài khoản chưa xác thực quá hạn:', cleanupError);
        }
      });
    } catch {
      // after() ném lỗi khi route được gọi trực tiếp ngoài request scope của Next (test tích hợp): bỏ qua việc dọn nền
    }

    const users = await User.find()
      .select('-password -verificationCode +passwordResetTokenHash +passwordResetExpiresAt')
      .sort({ createdAt: -1 })
      .lean<Array<CachedAdminUserRecord & { passwordResetTokenHash?: string }>>();

    // Chỉ giữ cờ boolean hasActiveResetToken trong cache, tuyệt đối không lưu hay trả passwordResetTokenHash
    const safeCachedUsers: CachedAdminUserRecord[] = users.map((user) => {
      const { passwordResetTokenHash, ...rest } = user;
      return {
        ...rest,
        hasActiveResetToken: Boolean(passwordResetTokenHash),
      };
    });

    await setApiCache(ADMIN_USERS_CACHE_KEY, safeCachedUsers, ADMIN_USERS_CACHE_TTL);

    return NextResponse.json(attachPasswordResetStatus(safeCachedUsers), {
      headers: {
        'Cache-Control': 'private, no-cache, stale-while-revalidate=30',
        'X-Sutie-Cache': 'MISS',
      },
    });
  } catch (error) {
    console.error('Lỗi lấy danh sách người dùng:', error);
    void logApiError({
      module: '[GET] /api/admin/users',
      error,
      request,
      statusCode: 500,
    });
    return NextResponse.json(
      { error: 'Không thể tải danh sách người dùng.' },
      { status: 500 }
    );
  }
}

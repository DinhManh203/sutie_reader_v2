import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { getAuthUser, isAdmin } from '@/lib/auth';
import { logApiAction, logApiError } from '@/lib/telegramLogger';
import { Donation } from '@/models/Donation';
import { DonationInvoice } from '@/models/DonationInvoice';

export const dynamic = 'force-dynamic';

const deleteDonationsSchema = z.object({
  ids: z
    .array(
      z
        .string()
        .trim()
        .regex(/^[0-9a-fA-F]{24}$/, 'ID giao dịch không hợp lệ')
    )
    .min(1, 'Chọn ít nhất một giao dịch.')
    .max(500, 'Mỗi lần chỉ có thể xóa tối đa 500 giao dịch.'),
});

async function queryDonationsSummary() {
  const stats = await Donation.aggregate<{
    totalCount: number;
    totalAmount: number;
    donateCount: number;
    donateAmount: number;
  }>([
    {
      $group: {
        _id: null,
        totalCount: { $sum: 1 },
        totalAmount: { $sum: '$amount' },
        donateCount: {
          $sum: { $cond: [{ $eq: ['$matchedKeyword', true] }, 1, 0] },
        },
        donateAmount: {
          $sum: { $cond: [{ $eq: ['$matchedKeyword', true] }, '$amount', 0] },
        },
      },
    },
  ]);

  const summary = stats[0] || {
    totalCount: 0,
    totalAmount: 0,
    donateCount: 0,
    donateAmount: 0,
  };

  return {
    totalCount: summary.totalCount,
    totalAmount: summary.totalAmount,
    donateCount: summary.donateCount,
    donateAmount: summary.donateAmount,
  };
}

export async function GET(request: NextRequest) {
  try {
    if (!(await isAdmin(request))) {
      return NextResponse.json({ error: 'Không có quyền truy cập' }, { status: 403 });
    }

    const requestedLimit = Number(request.nextUrl.searchParams.get('limit') ?? '50');
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(Math.floor(requestedLimit), 1), 500)
      : 50;

    await connectDB();

    const [donations, summary] = await Promise.all([
      Donation.find()
        .select('-dedupeHash')
        .sort({ receivedAt: -1, createdAt: -1 })
        .limit(limit)
        .lean(),
      queryDonationsSummary(),
    ]);

    return NextResponse.json({ donations, summary });
  } catch (error) {
    console.error('Lỗi lấy danh sách donate:', error);
    void logApiError({
      module: '[GET] /api/admin/donations',
      error,
      request,
      statusCode: 500,
    });
    return NextResponse.json(
      { error: 'Không thể tải dữ liệu ủng hộ.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!(await isAdmin(request))) {
      return NextResponse.json({ error: 'Không có quyền truy cập' }, { status: 403 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Dữ liệu JSON không hợp lệ' }, { status: 400 });
    }

    const parsed = deleteDonationsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Danh sách ID giao dịch không hợp lệ' },
        { status: 400 }
      );
    }

    const uniqueIds = Array.from(new Set(parsed.data.ids));

    await connectDB();

    const deleteResult = await Donation.deleteMany({ _id: { $in: uniqueIds } });
    // Gỡ liên kết tham chiếu trên hóa đơn (giữ nguyên trạng thái đã thanh toán của hóa đơn)
    if (deleteResult.deletedCount > 0) {
      await DonationInvoice.updateMany(
        { donationId: { $in: uniqueIds } },
        { $set: { donationId: null } }
      );
    }

    const summary = await queryDonationsSummary();

    const currentUser = await getAuthUser(request);
    void logApiAction({
      module: '[DELETE] /api/admin/donations',
      action: 'Xóa giao dịch ủng hộ',
      level: 'warn',
      request,
      user: currentUser,
      details: {
        requestedCount: uniqueIds.length,
        deletedCount: deleteResult.deletedCount,
      },
    });

    return NextResponse.json({
      deletedCount: deleteResult.deletedCount,
      summary,
    });
  } catch (error) {
    console.error('Lỗi xóa giao dịch donate:', error);
    void logApiError({
      module: '[DELETE] /api/admin/donations',
      error,
      request,
      statusCode: 500,
    });
    return NextResponse.json(
      { error: 'Không thể xóa giao dịch ủng hộ.' },
      { status: 500 }
    );
  }
}

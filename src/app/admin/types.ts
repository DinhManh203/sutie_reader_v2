import type { PasswordResetStatusInfo } from '@/lib/passwordReset';

export type AdminTabKey = 'posts' | 'shares' | 'tags' | 'users' | 'donations';

export const ADMIN_TAB_KEYS: readonly AdminTabKey[] = [
    'posts',
    'shares',
    'tags',
    'users',
    'donations',
] as const;

export function parseAdminTab(value?: string | null): AdminTabKey {
    if (value && (ADMIN_TAB_KEYS as readonly string[]).includes(value)) {
        return value as AdminTabKey;
    }
    return 'posts';
}

export interface Post {
    _id: string;
    title: string;
    description?: string;
    tags?: string[];
    content: string;
    images: string[];
    author: string;
    translator?: string;
    accessType?: 'restricted' | 'public';
    createdAt: string;
}

export interface AdminUser {
    _id: string;
    email: string;
    name?: string;
    role?: string;
    avatar?: string;
    isVerified?: boolean;
    passwordReset?: PasswordResetStatusInfo;
    createdAt: string;
}

export interface DeletedAccountRecord {
    _id: string;
    email: string;
    name?: string;
    role?: 'user' | 'admin';
    verificationExpiresAt?: string;
    deletionReason: 'unverified_expired_24h';
    deletionTrigger: 'login' | 'verify' | 'system';
    deletedAt: string;
}

export interface SharedGuestUser {
    userId?: string;
    email: string;
    name: string;
    avatar?: string;
    role: 'guest';
    lastAccessedAt: string;
    readingTime?: number;
}

export interface SharedStoryPost {
    _id: string;
    title: string;
    author: string;
    translator?: string;
    accessType: 'restricted' | 'public';
    thumbnail: string;
    images: string[];
    tags: string[];
    createdAt?: string;
    lastGuestAccess: string;
    totalGuestVisits: number;
    guestUsers: SharedGuestUser[];
}

export interface SharesStats {
    totalStoriesWithGuests: number;
    totalUniqueGuests: number;
    totalGuestVisits: number;
}

export interface DonationRecord {
    _id: string;
    amount: number;
    note?: string;
    description?: string;
    invoiceCode?: string;
    donorName?: string;
    donorMessage?: string;
    matchedKeyword?: boolean;
    gateway?: string;
    accountNumber?: string;
    source?: string;
    transactionTimeText?: string;
    telegramSent?: boolean;
    receivedAt?: string;
    createdAt?: string;
}

export interface DonationsSummary {
    totalCount: number;
    totalAmount: number;
    donateCount: number;
    donateAmount: number;
}

export interface AdminKpiItem {
    label: string;
    value: string | number;
    hint?: string;
    tone?: 'default' | 'emerald' | 'amber' | 'destructive';
}

export const EMPTY_SHARES_STATS: SharesStats = {
    totalStoriesWithGuests: 0,
    totalUniqueGuests: 0,
    totalGuestVisits: 0,
};

export const EMPTY_DONATIONS_SUMMARY: DonationsSummary = {
    totalCount: 0,
    totalAmount: 0,
    donateCount: 0,
    donateAmount: 0,
};

const DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
});

const DATETIME_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
});

const VND_FORMATTER = new Intl.NumberFormat('vi-VN');

export function formatShortDate(value?: string | Date): string {
    if (!value) return '--';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '--' : DATE_FORMATTER.format(d);
}

export function formatDateTime(value?: string | Date): string {
    if (!value) return '--';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '--' : DATETIME_FORMATTER.format(d);
}

export function formatVnd(amount?: number): string {
    if (typeof amount !== 'number' || !Number.isFinite(amount)) return '0đ';
    return `${VND_FORMATTER.format(amount)}đ`;
}

export const formatGuestAccessTime = (isoString?: string | Date) => {
    if (!isoString) return 'Chưa ghi nhận';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Chưa ghi nhận';
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (diffSec < 60) return 'Vừa xong';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} phút trước`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours} giờ trước`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return DATETIME_FORMATTER.format(date);
};

export const formatReadingTime = (seconds?: number): string => {
    if (!seconds || seconds <= 0) return 'Dưới 1 phút';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remSeconds = seconds % 60;
    const parts: string[] = [];
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (remSeconds > 0 && hours === 0) parts.push(`${remSeconds}s`);
    return parts.join(' ') || 'Dưới 1 phút';
};

export const ADMIN_EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const ADMIN_INDICATOR_SPRING = { type: 'spring' as const, stiffness: 420, damping: 32 };
export const ADMIN_TAP_SPRING = { type: 'spring' as const, stiffness: 500, damping: 30 };

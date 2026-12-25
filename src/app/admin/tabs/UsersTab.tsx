'use client';

import { useState, useMemo, memo, useCallback, type RefObject } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import { KeyRound, Loader2, Trash2, User, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Pagination } from '@/components/Pagination';
import { UserRoleSelect } from '@/components/UserRoleSelect';
import { getOptimizedImageUrl } from '@/lib/utils';
import {
    ADMIN_EASE_OUT,
    ADMIN_TAP_SPRING,
    formatDateTime,
    formatShortDate,
    type AdminUser,
    type DeletedAccountRecord,
} from '../types';
import {
    AdminEmptyState,
    KpiStrip,
    SearchField,
    SegmentedFilter,
} from '../components/AdminControls';
import { SessionElapsedTime } from '../components/SessionElapsedTime';

type UsersSubTab = 'active' | 'deleted';
type RoleFilter = 'all' | 'admin' | 'user' | 'guest';

const ROLE_FILTER_LABELS: Record<RoleFilter, string> = {
    all: 'Tất cả vai trò',
    admin: 'Quản trị viên',
    user: 'Thành viên',
    guest: 'Khách',
};

type PasswordResetStatus = NonNullable<AdminUser['passwordReset']>['status'];
type ResetFilter = 'all' | PasswordResetStatus;

const RESET_FILTER_LABELS: Record<ResetFilter, string> = {
    all: 'Mọi trạng thái mật khẩu',
    pending: 'Chưa đổi · còn hạn',
    expired: 'Chưa đổi · hết hạn',
    completed: 'Đã đổi mật khẩu',
    none: 'Chưa gửi liên kết',
};

const ROWS_PER_PAGE = 8;

interface UsersTabProps {
    currentUserEmail?: string;
    usersList: AdminUser[];
    isUsersLoading: boolean;
    usersLoadError: string | null;
    updatingRoleId: string | null;
    resettingPasswordId?: string | null;
    onChangeRole: (user: AdminUser, newRole: 'guest' | 'user' | 'admin') => void;
    onResetPassword: (user: AdminUser) => void;
    onDeleteUser: (user: AdminUser) => void;
    deletedAccounts: DeletedAccountRecord[];
    isDeletedAccountsLoading: boolean;
    searchQuery: string;
    onSearchChange: (val: string) => void;
    searchInputRef?: RefObject<HTMLInputElement | null>;
    usersPage: number;
    onUsersPageChange: (page: number) => void;
    deletedAccountsPage: number;
    onDeletedAccountsPageChange: (page: number) => void;
}

function VerificationBadge({ isAdminUser, isVerified }: { isAdminUser: boolean; isVerified: boolean }) {
    if (isAdminUser) {
        return (
            <span className="inline-flex min-h-6 items-center rounded-[6px] border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300 whitespace-nowrap">
                Miễn xác thực
            </span>
        );
    }
    if (isVerified) {
        return (
            <span className="inline-flex min-h-6 items-center rounded-[6px] border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                Đã xác thực
            </span>
        );
    }
    return (
        <span className="inline-flex min-h-6 items-center rounded-[6px] border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
            Chưa xác thực
        </span>
    );
}

function getPasswordResetSearchLabel(passwordReset?: AdminUser['passwordReset']): string {
    switch (passwordReset?.status) {
        case 'completed':
            return 'đã đổi mật khẩu';
        case 'pending':
            return 'chưa đổi mật khẩu còn hạn';
        case 'expired':
            return 'chưa đổi mật khẩu hết hạn';
        default:
            return '';
    }
}

function PasswordResetStatusBadge({
    passwordReset,
    compact = false,
}: {
    passwordReset?: AdminUser['passwordReset'];
    compact?: boolean;
}) {
    const status = passwordReset?.status || 'none';
    const sentLabel = passwordReset?.sentAt ? formatDateTime(passwordReset.sentAt) : null;
    const expiresLabel = passwordReset?.expiresAt ? formatDateTime(passwordReset.expiresAt) : null;
    const changedLabel = formatDateTime(passwordReset?.completedAt || passwordReset?.changedAt || undefined);

    if (status === 'completed') {
        const title = [
            sentLabel ? `Đã gửi: ${sentLabel}` : null,
            changedLabel !== '--' ? `Đã đổi: ${changedLabel}` : null,
        ]
            .filter(Boolean)
            .join(' · ');
        return (
            <div className={compact ? 'inline-flex flex-wrap items-center gap-1.5' : 'flex flex-col items-start gap-0.5'} title={title || 'Người dùng đã đổi mật khẩu'}>
                <span className="inline-flex min-h-6 items-center rounded-[6px] border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    Đã đổi mật khẩu
                </span>
                {changedLabel !== '--' && (
                    <span className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                        {changedLabel}
                    </span>
                )}
            </div>
        );
    }

    if (status === 'pending') {
        const title = [
            sentLabel ? `Đã gửi: ${sentLabel}` : null,
            expiresLabel ? `Hết hạn: ${expiresLabel}` : null,
        ]
            .filter(Boolean)
            .join(' · ');
        return (
            <div className={compact ? 'inline-flex flex-wrap items-center gap-1.5' : 'flex flex-col items-start gap-0.5'} title={title || 'Người dùng chưa đổi mật khẩu, liên kết còn hiệu lực'}>
                <span className="inline-flex min-h-6 items-center rounded-[6px] border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                    Chưa đổi · còn hạn
                </span>
                {sentLabel && (
                    <span className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                        Gửi {sentLabel}
                    </span>
                )}
                {expiresLabel && (
                    <span className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                        Hạn {expiresLabel}
                    </span>
                )}
            </div>
        );
    }

    if (status === 'expired') {
        const title = [
            sentLabel ? `Đã gửi: ${sentLabel}` : null,
            expiresLabel ? `Hết hạn: ${expiresLabel}` : null,
        ]
            .filter(Boolean)
            .join(' · ');
        return (
            <div className={compact ? 'inline-flex flex-wrap items-center gap-1.5' : 'flex flex-col items-start gap-0.5'} title={title || 'Người dùng chưa đổi mật khẩu, liên kết không còn dùng được'}>
                <span className="inline-flex min-h-6 items-center rounded-[6px] border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-400 whitespace-nowrap">
                    Chưa đổi · hết hạn
                </span>
                {sentLabel && (
                    <span className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                        Gửi {sentLabel}
                    </span>
                )}
            </div>
        );
    }

    if (compact) return null;

    return (
        <span
            className="text-xs text-muted-foreground"
            title={
                passwordReset?.changedAt
                    ? `Đổi mật khẩu gần nhất: ${formatDateTime(passwordReset.changedAt)}`
                    : 'Chưa gửi liên kết đặt lại mật khẩu'
            }
        >
            —
        </span>
    );
}

const UserTableRow = memo(function UserTableRow({
    user,
    index,
    isCurrentUser,
    isUpdatingRole,
    isResettingPassword,
    onChangeRole,
    onResetPassword,
    onDeleteUser,
}: {
    user: AdminUser;
    index: number;
    isCurrentUser: boolean;
    isUpdatingRole: boolean;
    isResettingPassword: boolean;
    onChangeRole: (user: AdminUser, newRole: 'guest' | 'user' | 'admin') => void;
    onResetPassword: (user: AdminUser) => void;
    onDeleteUser: (user: AdminUser) => void;
}) {
    const handleRoleChange = useCallback(
        (newRole: 'guest' | 'user' | 'admin') => onChangeRole(user, newRole),
        [onChangeRole, user]
    );
    const handleResetPassword = useCallback(() => onResetPassword(user), [onResetPassword, user]);
    const handleDelete = useCallback(() => onDeleteUser(user), [onDeleteUser, user]);
    const isUnverifiedNonAdmin = user.role !== 'admin' && !user.isVerified;
    const isResetDisabled = isCurrentUser || isUnverifiedNonAdmin || isResettingPassword;
    const resetTitle = isCurrentUser
        ? 'Bạn không thể gửi liên kết đặt lại mật khẩu cho chính mình'
        : isUnverifiedNonAdmin
            ? 'Người dùng cần xác thực email trước khi nhận liên kết'
            : isResettingPassword
                ? 'Đang gửi liên kết đặt lại mật khẩu…'
                : `Gửi liên kết đặt lại mật khẩu đến ${user.email}`;

    return (
        <motion.tr
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, delay: Math.min(index, 6) * 0.02, ease: ADMIN_EASE_OUT }}
            className="scroll-mt-32 transition-colors [@media(hover:hover)]:hover:bg-muted/35"
        >
            <td className="py-3 pr-4 pl-2 min-w-[230px]">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                        <div className="relative h-9 w-9 overflow-hidden rounded-[7px] border border-border/60 bg-muted/40">
                            {user.avatar ? (
                                <Image
                                    src={getOptimizedImageUrl(user.avatar)}
                                    alt={user.name || 'Ảnh đại diện'}
                                    fill
                                    sizes="36px"
                                    loading="lazy"
                                    decoding="async"
                                    className="object-cover"
                                    unoptimized
                                />
                            ) : (
                                <User className="w-4 h-4 m-2.5 text-muted-foreground" aria-hidden="true" />
                            )}
                        </div>
                        <span
                            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-card ${
                                isCurrentUser ? 'bg-emerald-500' : 'bg-muted-foreground/40'
                            }`}
                            title={isCurrentUser ? 'Tài khoản của bạn' : 'Tài khoản khác'}
                            aria-hidden="true"
                        />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                            {user.name || 'Ẩn danh'}
                        </p>
                        <p className="admin-wrap-anywhere truncate text-xs text-muted-foreground">
                            {user.email}
                        </p>
                    </div>
                </div>
            </td>
            <td className="py-3 px-3 whitespace-nowrap">
                <UserRoleSelect
                    role={user.role || 'guest'}
                    disabled={isCurrentUser}
                    isLoading={isUpdatingRole}
                    onChange={handleRoleChange}
                />
            </td>
            <td className="py-3 px-3 whitespace-nowrap">
                <VerificationBadge isAdminUser={user.role === 'admin'} isVerified={Boolean(user.isVerified)} />
            </td>
            <td className="py-3 px-3 whitespace-nowrap">
                <PasswordResetStatusBadge passwordReset={user.passwordReset} />
            </td>
            <td className="py-3 px-3 whitespace-nowrap text-xs">
                {isCurrentUser ? (
                    <span className="inline-flex min-h-6 items-center gap-1.5 rounded-[6px] border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                        <SessionElapsedTime />
                    </span>
                ) : (
                    <span className="text-muted-foreground">—</span>
                )}
            </td>
            <td className="py-3 px-3 text-right text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                {formatShortDate(user.createdAt)}
            </td>
            <td className="py-3 pl-3 pr-2 text-right whitespace-nowrap">
                <div className="inline-flex items-center justify-end gap-1.5">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isResetDisabled}
                        onClick={handleResetPassword}
                        aria-label={resetTitle}
                        title={resetTitle}
                        className="h-8 rounded-[7px] px-2.5 text-xs font-medium whitespace-nowrap disabled:opacity-40"
                    >
                        {isResettingPassword ? (
                            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" aria-hidden="true" />
                        ) : (
                            <KeyRound className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                        )}
                        {isResettingPassword ? 'Đang gửi…' : 'Đặt lại mật khẩu'}
                    </Button>
                    <motion.button
                        type="button"
                        disabled={isCurrentUser}
                        whileTap={isCurrentUser ? undefined : { scale: 0.92 }}
                        transition={ADMIN_TAP_SPRING}
                        onClick={handleDelete}
                        aria-label={isCurrentUser ? 'Không thể tự xóa tài khoản của chính mình' : `Xóa tài khoản ${user.email}`}
                        title={isCurrentUser ? 'Không thể tự xóa tài khoản của chính mình' : 'Xóa tài khoản'}
                        className="admin-touch-target inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground transition-colors disabled:opacity-35 disabled:cursor-not-allowed [@media(hover:hover)]:enabled:hover:bg-destructive/10 [@media(hover:hover)]:enabled:hover:text-destructive focus-visible:text-destructive"
                    >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </motion.button>
                </div>
            </td>
        </motion.tr>
    );
});

const UserMobileCard = memo(function UserMobileCard({
    user,
    index,
    isCurrentUser,
    isUpdatingRole,
    isResettingPassword,
    onChangeRole,
    onResetPassword,
    onDeleteUser,
}: {
    user: AdminUser;
    index: number;
    isCurrentUser: boolean;
    isUpdatingRole: boolean;
    isResettingPassword: boolean;
    onChangeRole: (user: AdminUser, newRole: 'guest' | 'user' | 'admin') => void;
    onResetPassword: (user: AdminUser) => void;
    onDeleteUser: (user: AdminUser) => void;
}) {
    const handleRoleChange = useCallback(
        (newRole: 'guest' | 'user' | 'admin') => onChangeRole(user, newRole),
        [onChangeRole, user]
    );
    const handleResetPassword = useCallback(() => onResetPassword(user), [onResetPassword, user]);
    const handleDelete = useCallback(() => onDeleteUser(user), [onDeleteUser, user]);
    const isUnverifiedNonAdmin = user.role !== 'admin' && !user.isVerified;
    const isResetDisabled = isCurrentUser || isUnverifiedNonAdmin || isResettingPassword;
    const resetTitle = isCurrentUser
        ? 'Bạn không thể gửi liên kết đặt lại mật khẩu cho chính mình'
        : isUnverifiedNonAdmin
            ? 'Người dùng cần xác thực email trước khi nhận liên kết'
            : isResettingPassword
                ? 'Đang gửi liên kết đặt lại mật khẩu…'
                : `Gửi liên kết đặt lại mật khẩu đến ${user.email}`;

    return (
        <motion.article
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, delay: Math.min(index, 6) * 0.02, ease: ADMIN_EASE_OUT }}
            className="rounded-[8px] border border-border/65 bg-background/60 p-3 min-w-0 space-y-3"
        >
            <div className="flex items-start gap-3 min-w-0">
                <div className="relative shrink-0">
                    <div className="relative h-10 w-10 overflow-hidden rounded-[7px] border border-border/60 bg-muted/40">
                        {user.avatar ? (
                            <Image
                                src={getOptimizedImageUrl(user.avatar)}
                                alt={user.name || 'Ảnh đại diện'}
                                fill
                                sizes="40px"
                                loading="lazy"
                                decoding="async"
                                className="object-cover"
                                unoptimized
                            />
                        ) : (
                            <User className="w-4 h-4 m-3 text-muted-foreground" aria-hidden="true" />
                        )}
                    </div>
                    <span
                        className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-card ${
                            isCurrentUser ? 'bg-emerald-500' : 'bg-muted-foreground/40'
                        }`}
                        aria-hidden="true"
                    />
                </div>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{user.name || 'Ẩn danh'}</p>
                    <p className="admin-wrap-anywhere text-xs text-muted-foreground">{user.email}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <UserRoleSelect
                            role={user.role || 'guest'}
                            disabled={isCurrentUser}
                            isLoading={isUpdatingRole}
                            size="sm"
                            onChange={handleRoleChange}
                        />
                        <VerificationBadge isAdminUser={user.role === 'admin'} isVerified={Boolean(user.isVerified)} />
                        <PasswordResetStatusBadge passwordReset={user.passwordReset} compact />
                    </div>
                </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2.5 text-[11px] text-muted-foreground tabular-nums">
                <span>
                    {isCurrentUser ? (
                        <>
                            Thời gian mở mục này: <SessionElapsedTime className="font-mono text-foreground" />
                        </>
                    ) : (
                        `Tham gia: ${formatShortDate(user.createdAt)}`
                    )}
                </span>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isResetDisabled}
                        onClick={handleResetPassword}
                        aria-label={resetTitle}
                        title={resetTitle}
                        className="admin-touch-row-btn h-8 rounded-[7px] text-xs whitespace-nowrap disabled:opacity-40"
                    >
                        {isResettingPassword ? (
                            <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" aria-hidden="true" />
                        ) : (
                            <KeyRound className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                        )}
                        {isResettingPassword ? 'Đang gửi…' : 'Đặt lại mật khẩu'}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isCurrentUser}
                        onClick={handleDelete}
                        title={isCurrentUser ? 'Không thể tự xóa tài khoản của chính mình' : 'Xóa tài khoản'}
                        className="admin-touch-row-btn h-8 rounded-[7px] text-xs text-destructive border-destructive/30 disabled:opacity-40 [@media(hover:hover)]:enabled:hover:bg-destructive/10 [@media(hover:hover)]:enabled:hover:text-destructive"
                    >
                        <Trash2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                        Xóa
                    </Button>
                </div>
            </div>
        </motion.article>
    );
});

export const UsersTab = memo(function UsersTab({
    currentUserEmail,
    usersList,
    isUsersLoading,
    usersLoadError,
    updatingRoleId,
    resettingPasswordId = null,
    onChangeRole,
    onResetPassword,
    onDeleteUser,
    deletedAccounts,
    isDeletedAccountsLoading,
    searchQuery,
    onSearchChange,
    searchInputRef,
    usersPage,
    onUsersPageChange,
    deletedAccountsPage,
    onDeletedAccountsPageChange,
}: UsersTabProps) {
    const [subTab, setSubTab] = useState<UsersSubTab>('active');
    const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
    const [resetFilter, setResetFilter] = useState<ResetFilter>('all');

    const lowercaseSearch = useMemo(() => searchQuery.trim().toLowerCase(), [searchQuery]);

    const roleStats = useMemo(() => {
        let adminCount = 0;
        let verifiedCount = 0;
        let unverifiedCount = 0;
        for (const u of usersList) {
            if (u.role === 'admin') {
                adminCount += 1;
                verifiedCount += 1;
            } else if (u.isVerified) {
                verifiedCount += 1;
            } else {
                unverifiedCount += 1;
            }
        }
        return { adminCount, verifiedCount, unverifiedCount };
    }, [usersList]);

    const kpiItems = useMemo(
        () => [
            { label: 'Tổng số tài khoản', value: usersList.length },
            { label: 'Quản trị viên', value: roleStats.adminCount },
            {
                label: 'Đã xác thực',
                value: roleStats.verifiedCount,
                hint: roleStats.unverifiedCount > 0 ? `${roleStats.unverifiedCount} chưa xác thực` : undefined,
                tone: roleStats.unverifiedCount > 0 ? ('amber' as const) : ('emerald' as const),
            },
        ],
        [usersList.length, roleStats]
    );

    const resetCounts = useMemo(() => {
        const counts: Record<ResetFilter, number> = {
            all: usersList.length,
            pending: 0,
            expired: 0,
            completed: 0,
            none: 0,
        };
        for (const u of usersList) counts[u.passwordReset?.status || 'none'] += 1;
        return counts;
    }, [usersList]);

    const indexedUsers = useMemo(
        () =>
            usersList.map((u) => {
                const verificationLabel =
                    u.role === 'admin'
                        ? 'miễn xác thực'
                        : u.isVerified
                            ? 'đã xác thực'
                            : 'chưa xác thực';
                return {
                    user: u,
                    searchText: `${u.name || ''} ${u.email || ''} ${verificationLabel} ${getPasswordResetSearchLabel(u.passwordReset)}`.toLowerCase(),
                };
            }),
        [usersList]
    );

    const filteredUsers = useMemo(() => {
        return indexedUsers
            .filter(({ user, searchText }) => {
                const normalizedRole = user.role === 'admin' ? 'admin' : user.role === 'user' ? 'user' : 'guest';
                if (roleFilter !== 'all' && normalizedRole !== roleFilter) return false;
                if (resetFilter !== 'all' && (user.passwordReset?.status || 'none') !== resetFilter) return false;
                if (lowercaseSearch && !searchText.includes(lowercaseSearch)) return false;
                return true;
            })
            .map(({ user }) => user);
    }, [indexedUsers, roleFilter, resetFilter, lowercaseSearch]);

    const indexedDeleted = useMemo(
        () =>
            deletedAccounts.map((account) => {
                const triggerLabel =
                    account.deletionTrigger === 'verify'
                        ? 'xac thuc xác thực'
                        : account.deletionTrigger === 'system'
                            ? 'he thong hệ thống'
                            : 'dang nhap đăng nhập';
                return {
                    account,
                    searchText: `${account.name || ''} ${account.email || ''} ${triggerLabel}`.toLowerCase(),
                };
            }),
        [deletedAccounts]
    );

    const filteredDeleted = useMemo(() => {
        if (!lowercaseSearch) return deletedAccounts;
        return indexedDeleted
            .filter((item) => item.searchText.includes(lowercaseSearch))
            .map((item) => item.account);
    }, [indexedDeleted, deletedAccounts, lowercaseSearch]);

    const totalUsersPages = Math.max(1, Math.ceil(filteredUsers.length / ROWS_PER_PAGE));
    const totalDeletedPages = Math.max(1, Math.ceil(filteredDeleted.length / ROWS_PER_PAGE));
    const activeUsersPage = Math.min(usersPage, totalUsersPages);
    const activeDeletedPage = Math.min(deletedAccountsPage, totalDeletedPages);

    const paginatedUsers = useMemo(
        () => filteredUsers.slice((activeUsersPage - 1) * ROWS_PER_PAGE, activeUsersPage * ROWS_PER_PAGE),
        [filteredUsers, activeUsersPage]
    );

    const paginatedDeleted = useMemo(
        () => filteredDeleted.slice((activeDeletedPage - 1) * ROWS_PER_PAGE, activeDeletedPage * ROWS_PER_PAGE),
        [filteredDeleted, activeDeletedPage]
    );

    const hasUserFilter = Boolean(lowercaseSearch) || roleFilter !== 'all' || resetFilter !== 'all';

    return (
        <div className="min-w-0">
            <KpiStrip items={kpiItems} />

            {/* Toolbar */}
            <div className="admin-toolbar border-b border-border/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1 basis-full sm:basis-auto">
                    <SegmentedFilter
                        layoutId="users-subtab"
                        ariaLabel="Chọn nhóm tài khoản"
                        value={subTab}
                        onChange={(next) => setSubTab(next)}
                        options={[
                            { value: 'active', label: 'Hiện tại', count: usersList.length },
                            { value: 'deleted', label: 'Đã xóa tự động', count: deletedAccounts.length },
                        ]}
                    />

                    <SearchField
                        value={searchQuery}
                        onChange={(val) => {
                            onSearchChange(val);
                            onUsersPageChange(1);
                            onDeletedAccountsPageChange(1);
                        }}
                        placeholder={
                            subTab === 'active'
                                ? 'Tìm tên, email, trạng thái xác thực…'
                                : 'Tìm tên, email, nguồn xóa…'
                        }
                        ariaLabel="Tìm kiếm tài khoản"
                        inputRef={searchInputRef}
                        className="w-full sm:w-auto sm:max-w-xs flex-1 min-w-[160px]"
                    />
                </div>

                {subTab === 'active' && (
                    <Select
                        value={roleFilter}
                        onValueChange={(val) => {
                            if (val && val in ROLE_FILTER_LABELS) {
                                setRoleFilter(val as RoleFilter);
                                onUsersPageChange(1);
                            }
                        }}
                    >
                        <SelectTrigger
                            aria-label="Lọc theo vai trò"
                            className="h-9 w-full sm:w-auto min-w-[144px] rounded-[8px] border-border/80 bg-background/80 text-xs"
                        >
                            <SelectValue>{() => ROLE_FILTER_LABELS[roleFilter]}</SelectValue>
                        </SelectTrigger>
                        <SelectContent align="end" sideOffset={6} className="z-50 rounded-[8px]">
                            {(Object.keys(ROLE_FILTER_LABELS) as RoleFilter[]).map((key) => (
                                <SelectItem key={key} value={key} className="text-xs rounded-[6px]">
                                    {ROLE_FILTER_LABELS[key]}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}

                {subTab === 'active' && (
                    <Select
                        value={resetFilter}
                        onValueChange={(val) => {
                            if (val && val in RESET_FILTER_LABELS) {
                                setResetFilter(val as ResetFilter);
                                onUsersPageChange(1);
                            }
                        }}
                    >
                        <SelectTrigger
                            aria-label="Lọc theo trạng thái đổi mật khẩu"
                            className="h-9 w-full sm:w-auto min-w-[188px] rounded-[8px] border-border/80 bg-background/80 text-xs"
                        >
                            <SelectValue>{() => RESET_FILTER_LABELS[resetFilter]}</SelectValue>
                        </SelectTrigger>
                        <SelectContent align="end" sideOffset={6} className="z-50 rounded-[8px]">
                            {(Object.keys(RESET_FILTER_LABELS) as ResetFilter[]).map((key) => (
                                <SelectItem key={key} value={key} className="text-xs rounded-[6px]">
                                    {RESET_FILTER_LABELS[key]} ({resetCounts[key]})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
            </div>

            {/* Active Users Sub-tab */}
            {subTab === 'active' ? (
                <>
                    <div className="admin-section min-w-0">
                        {isUsersLoading ? (
                            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                                <Loader2 className="w-6 h-6 animate-spin mb-2.5 text-foreground/70" />
                                <p className="text-xs">Đang tải danh sách người dùng…</p>
                            </div>
                        ) : filteredUsers.length === 0 ? (
                            <AdminEmptyState
                                icon={<Users className="w-5 h-5" aria-hidden="true" />}
                                title={
                                    usersLoadError
                                        ? 'Không tải được danh sách người dùng'
                                        : hasUserFilter
                                            ? 'Không tìm thấy người dùng phù hợp'
                                            : 'Chưa có người dùng'
                                }
                                description={usersLoadError || (hasUserFilter ? 'Hãy thử từ khóa khác hoặc đổi bộ lọc.' : undefined)}
                                action={
                                    hasUserFilter ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                onSearchChange('');
                                                setRoleFilter('all');
                                                setResetFilter('all');
                                                onUsersPageChange(1);
                                            }}
                                            className="rounded-[8px] text-xs"
                                        >
                                            Đặt lại bộ lọc
                                        </Button>
                                    ) : undefined
                                }
                            />
                        ) : (
                            <div className="admin-cq-users">
                                <div className="admin-users-table overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-border/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                                <th className="py-2.5 pr-4 pl-2 font-medium">Người dùng</th>
                                                <th className="py-2.5 px-3 font-medium whitespace-nowrap">Vai trò</th>
                                                <th className="py-2.5 px-3 font-medium whitespace-nowrap">Xác thực</th>
                                                <th className="py-2.5 px-3 font-medium whitespace-nowrap">Đổi mật khẩu</th>
                                                <th className="py-2.5 px-3 font-medium whitespace-nowrap">Thời gian mở mục</th>
                                                <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Tham gia</th>
                                                <th className="py-2.5 pl-3 pr-2 font-medium text-right whitespace-nowrap">Hành động</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/50">
                                            {paginatedUsers.map((u, index) => (
                                                <UserTableRow
                                                    key={u._id}
                                                    user={u}
                                                    index={index}
                                                    isCurrentUser={u.email === currentUserEmail}
                                                    isUpdatingRole={updatingRoleId === u._id}
                                                    isResettingPassword={resettingPasswordId === u._id}
                                                    onChangeRole={onChangeRole}
                                                    onResetPassword={onResetPassword}
                                                    onDeleteUser={onDeleteUser}
                                                />
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="admin-users-cards">
                                    {paginatedUsers.map((u, index) => (
                                        <UserMobileCard
                                            key={u._id}
                                            user={u}
                                            index={index}
                                            isCurrentUser={u.email === currentUserEmail}
                                            isUpdatingRole={updatingRoleId === u._id}
                                            isResettingPassword={resettingPasswordId === u._id}
                                            onChangeRole={onChangeRole}
                                            onResetPassword={onResetPassword}
                                            onDeleteUser={onDeleteUser}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {filteredUsers.length > 0 && (
                        <div className="border-t border-border/60 px-[var(--admin-header-px)] py-3 space-y-3">
                            <p className="text-xs text-muted-foreground tabular-nums">
                                Trang {activeUsersPage}/{totalUsersPages} · {paginatedUsers.length}/{filteredUsers.length} tài khoản
                            </p>
                            {totalUsersPages > 1 && (
                                <Pagination
                                    page={activeUsersPage}
                                    totalPages={totalUsersPages}
                                    onPageChange={onUsersPageChange}
                                />
                            )}
                        </div>
                    )}
                </>
            ) : (
                /* Deleted Accounts Sub-tab */
                <>
                    <div className="admin-section min-w-0">
                        {isDeletedAccountsLoading ? (
                            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                                <Loader2 className="w-6 h-6 animate-spin mb-2.5 text-foreground/70" />
                                <p className="text-xs">Đang tải lịch sử xóa tài khoản…</p>
                            </div>
                        ) : filteredDeleted.length === 0 ? (
                            <AdminEmptyState
                                icon={<Users className="w-5 h-5" aria-hidden="true" />}
                                title={searchQuery ? 'Không tìm thấy bản ghi phù hợp' : 'Chưa có tài khoản bị xóa tự động'}
                                description="Danh sách ghi lại các tài khoản bị xóa tự động vì chưa xác thực trong vòng 24 giờ."
                            />
                        ) : (
                            <div className="admin-cq-deleted">
                                <div className="admin-deleted-table overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-border/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                                <th className="py-2.5 pr-4 pl-2 font-medium">Tài khoản</th>
                                                <th className="py-2.5 px-3 font-medium whitespace-nowrap">Nguồn xóa</th>
                                                <th className="py-2.5 px-3 font-medium whitespace-nowrap">Lý do</th>
                                                <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Hạn xác thực</th>
                                                <th className="py-2.5 pl-3 pr-2 font-medium text-right whitespace-nowrap">Thời điểm xóa</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/50">
                                            {paginatedDeleted.map((account, index) => (
                                                <motion.tr
                                                    key={account._id}
                                                    initial={{ opacity: 0, y: 4 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{
                                                        duration: 0.16,
                                                        delay: Math.min(index, 6) * 0.02,
                                                        ease: ADMIN_EASE_OUT,
                                                    }}
                                                    className="transition-colors [@media(hover:hover)]:hover:bg-muted/35"
                                                >
                                                    <td className="py-3 pr-4 pl-2 min-w-[200px]">
                                                        <p className="truncate text-sm font-medium text-foreground">
                                                            {account.name || 'Ẩn danh'}
                                                        </p>
                                                        <p className="admin-wrap-anywhere text-xs text-muted-foreground">
                                                            {account.email}
                                                        </p>
                                                    </td>
                                                    <td className="py-3 px-3 whitespace-nowrap">
                                                        <span className="inline-flex min-h-6 items-center rounded-[6px] bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                                            {account.deletionTrigger === 'verify'
                                                                ? 'Xác thực'
                                                                : account.deletionTrigger === 'system'
                                                                    ? 'Hệ thống'
                                                                    : 'Đăng nhập'}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-3 whitespace-nowrap">
                                                        <span className="inline-flex min-h-6 items-center rounded-[6px] border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                                            Quá hạn xác thực 24 giờ
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-3 text-right text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                                        {formatDateTime(account.verificationExpiresAt)}
                                                    </td>
                                                    <td className="py-3 pl-3 pr-2 text-right text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                                        {formatDateTime(account.deletedAt)}
                                                    </td>
                                                </motion.tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="admin-deleted-cards">
                                    {paginatedDeleted.map((account, index) => (
                                        <motion.article
                                            key={account._id}
                                            initial={{ opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{
                                                duration: 0.16,
                                                delay: Math.min(index, 6) * 0.02,
                                                ease: ADMIN_EASE_OUT,
                                            }}
                                            className="rounded-[8px] border border-border/65 bg-background/60 p-3 space-y-2.5 min-w-0"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {account.name || 'Ẩn danh'}
                                                </p>
                                                <p className="admin-wrap-anywhere text-xs text-muted-foreground">
                                                    {account.email}
                                                </p>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                <span className="inline-flex min-h-6 items-center rounded-[6px] bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                                    {account.deletionTrigger === 'verify'
                                                        ? 'Xác thực'
                                                        : account.deletionTrigger === 'system'
                                                            ? 'Hệ thống'
                                                            : 'Đăng nhập'}
                                                </span>
                                                <span className="inline-flex min-h-6 items-center rounded-[6px] border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                                    Quá hạn xác thực 24 giờ
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 border-t border-border/50 pt-2 text-[11px] text-muted-foreground tabular-nums">
                                                <div>
                                                    <p>Hạn xác thực</p>
                                                    <p className="mt-0.5 text-foreground">
                                                        {formatDateTime(account.verificationExpiresAt)}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p>Thời điểm xóa</p>
                                                    <p className="mt-0.5 text-foreground">
                                                        {formatDateTime(account.deletedAt)}
                                                    </p>
                                                </div>
                                            </div>
                                        </motion.article>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {filteredDeleted.length > 0 && (
                        <div className="border-t border-border/60 px-[var(--admin-header-px)] py-3 space-y-3">
                            <p className="text-xs text-muted-foreground tabular-nums">
                                Trang {activeDeletedPage}/{totalDeletedPages} · {paginatedDeleted.length}/{filteredDeleted.length} tài khoản
                            </p>
                            {totalDeletedPages > 1 && (
                                <Pagination
                                    page={activeDeletedPage}
                                    totalPages={totalDeletedPages}
                                    onPageChange={onDeletedAccountsPageChange}
                                />
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
});

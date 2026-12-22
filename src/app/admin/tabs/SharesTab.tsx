'use client';

import { useMemo, memo, type RefObject } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
    Clock,
    ExternalLink,
    FileText,
    Loader2,
    Share2,
    UserCheck,
    Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/Pagination';
import { getOptimizedImageUrl } from '@/lib/utils';
import {
    ADMIN_EASE_OUT,
    formatGuestAccessTime,
    formatReadingTime,
    type SharedStoryPost,
    type SharesStats,
} from '../types';
import {
    AccessBadge,
    AdminEmptyState,
    KpiStrip,
    SearchField,
    SegmentedFilter,
} from '../components/AdminControls';

interface SharesTabProps {
    sharedPosts: SharedStoryPost[];
    stats: SharesStats;
    isLoading: boolean;
    searchQuery: string;
    onSearchChange: (val: string) => void;
    searchInputRef?: RefObject<HTMLInputElement | null>;
    onOpenShareDialog: (post: { id: string; title: string }) => void;
    page: number;
    onPageChange: (page: number) => void;
    accessFilter: 'all' | 'restricted' | 'public';
    onAccessFilterChange: (filter: 'all' | 'restricted' | 'public') => void;
}

const ROWS_PER_PAGE = 10;

export const SharesTab = memo(function SharesTab({
    sharedPosts,
    stats,
    isLoading,
    searchQuery,
    onSearchChange,
    searchInputRef,
    onOpenShareDialog,
    page,
    onPageChange,
    accessFilter,
    onAccessFilterChange,
}: SharesTabProps) {
    const lowercaseSearch = useMemo(() => searchQuery.trim().toLowerCase(), [searchQuery]);

    const kpiItems = useMemo(
        () => [
            { label: 'Truyện có khách đọc', value: stats.totalStoriesWithGuests },
            { label: 'Tài khoản khách', value: stats.totalUniqueGuests },
            { label: 'Lượt khách đọc', value: stats.totalGuestVisits },
        ],
        [stats]
    );

    const indexedSharedPosts = useMemo(
        () =>
            sharedPosts.map((post) => ({
                post,
                searchText: [
                    post.title,
                    post.author,
                    post.translator || '',
                    ...post.guestUsers.flatMap((u) => [u.email, u.name]),
                ]
                    .join(' ')
                    .toLowerCase(),
            })),
        [sharedPosts]
    );

    const filterCounts = useMemo(() => {
        let restricted = 0;
        let pub = 0;
        for (const p of sharedPosts) {
            if (p.accessType === 'public') pub += 1;
            else restricted += 1;
        }
        return { restricted, pub };
    }, [sharedPosts]);

    const filteredSharedPosts = useMemo(() => {
        return indexedSharedPosts
            .filter(({ post, searchText }) => {
                if (accessFilter !== 'all' && post.accessType !== accessFilter) return false;
                return !lowercaseSearch || searchText.includes(lowercaseSearch);
            })
            .map(({ post }) => post);
    }, [indexedSharedPosts, lowercaseSearch, accessFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredSharedPosts.length / ROWS_PER_PAGE));
    const activePage = Math.min(page, totalPages);
    const paginatedPosts = useMemo(
        () => filteredSharedPosts.slice((activePage - 1) * ROWS_PER_PAGE, activePage * ROWS_PER_PAGE),
        [filteredSharedPosts, activePage]
    );

    const hasFilter = Boolean(lowercaseSearch) || accessFilter !== 'all';

    return (
        <div className="min-w-0">
            <KpiStrip items={kpiItems} />

            {/* Toolbar */}
            <div className="admin-toolbar border-b border-border/60 flex flex-wrap items-center justify-between">
                <SearchField
                    value={searchQuery}
                    onChange={(val) => {
                        onSearchChange(val);
                        onPageChange(1);
                    }}
                    placeholder="Tìm tên truyện, tác giả, email khách..."
                    ariaLabel="Tìm kiếm truyện chia sẻ"
                    inputRef={searchInputRef}
                    className="sm:max-w-xs lg:max-w-sm flex-1 min-w-[200px]"
                />

                <SegmentedFilter
                    layoutId="shares-access-filter"
                    ariaLabel="Lọc quyền truy cập truyện chia sẻ"
                    value={accessFilter}
                    onChange={(next) => {
                        onAccessFilterChange(next);
                        onPageChange(1);
                    }}
                    options={[
                        { value: 'all', label: 'Tất cả', count: sharedPosts.length },
                        { value: 'restricted', label: 'Hạn chế', count: filterCounts.restricted },
                        { value: 'public', label: 'Công khai', count: filterCounts.pub },
                    ]}
                />
            </div>

            {/* Data Surface */}
            <div className="admin-section min-w-0">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                        <Loader2 className="w-6 h-6 animate-spin mb-2.5 text-foreground/70" />
                        <p className="text-xs">Đang tải danh sách chia sẻ...</p>
                    </div>
                ) : filteredSharedPosts.length === 0 ? (
                    <AdminEmptyState
                        icon={<Share2 className="w-5 h-5" aria-hidden="true" />}
                        title={hasFilter ? 'Không tìm thấy truyện phù hợp' : 'Chưa có truyện nào được khách truy cập'}
                        description={
                            hasFilter
                                ? 'Thử xóa từ khóa tìm kiếm hoặc đổi bộ lọc hiển thị.'
                                : 'Khi tài khoản Khách (guest) mở đọc truyện, thống kê sẽ hiển thị tại đây.'
                        }
                        action={
                            hasFilter ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        onSearchChange('');
                                        onAccessFilterChange('all');
                                        onPageChange(1);
                                    }}
                                    className="rounded-[8px] text-xs"
                                >
                                    Đặt lại bộ lọc
                                </Button>
                            ) : undefined
                        }
                    />
                ) : (
                    <div className="admin-cq-shares">
                        {/* Desktop Table */}
                        <div className="admin-shares-table overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-border/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                        <th className="py-2.5 pr-4 pl-2 font-medium min-w-[240px]">Bộ truyện</th>
                                        <th className="py-2.5 px-3 font-medium min-w-[240px]">Khách truy cập</th>
                                        <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Gần nhất</th>
                                        <th className="py-2.5 pl-3 pr-2 font-medium text-right whitespace-nowrap">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/50">
                                    {paginatedPosts.map((post, index) => (
                                        <motion.tr
                                            key={post._id}
                                            initial={{ opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{
                                                duration: 0.16,
                                                delay: Math.min(index, 6) * 0.02,
                                                ease: ADMIN_EASE_OUT,
                                            }}
                                            className="scroll-mt-32 transition-colors [@media(hover:hover)]:hover:bg-muted/35"
                                        >
                                            <td className="py-3 pr-4 pl-2">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="relative aspect-[3/4] w-10 shrink-0 overflow-hidden rounded-[6px] border border-border/60 bg-muted/40">
                                                        {post.thumbnail ? (
                                                            <Image
                                                                src={getOptimizedImageUrl(post.thumbnail)}
                                                                alt={post.title}
                                                                fill
                                                                sizes="40px"
                                                                loading="lazy"
                                                                decoding="async"
                                                                className="object-cover object-top"
                                                                unoptimized
                                                            />
                                                        ) : (
                                                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                                                <FileText className="w-4 h-4" aria-hidden="true" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <AccessBadge accessType={post.accessType} />
                                                        <p className="mt-1 truncate text-sm font-medium text-foreground">
                                                            {post.title}
                                                        </p>
                                                        <p className="truncate text-[11px] text-muted-foreground">
                                                            {post.author}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3 px-3">
                                                <div className="space-y-1.5">
                                                    <span className="inline-flex items-center gap-1 rounded-[5px] bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
                                                        <UserCheck className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                                                        {post.guestUsers.length} khách
                                                    </span>
                                                    <div className="flex flex-col gap-1">
                                                        {post.guestUsers.slice(0, 3).map((guest, i) => (
                                                            <div key={`${post._id}-${guest.email}-${i}`} className="flex items-center gap-2 text-xs min-w-0">
                                                                <div className="relative h-5 w-5 shrink-0 overflow-hidden rounded-full border border-border/70 bg-muted">
                                                                    {guest.avatar ? (
                                                                        <Image
                                                                            src={getOptimizedImageUrl(guest.avatar)}
                                                                            alt={guest.name}
                                                                            fill
                                                                            sizes="20px"
                                                                            loading="lazy"
                                                                            decoding="async"
                                                                            className="object-cover"
                                                                            unoptimized
                                                                        />
                                                                    ) : (
                                                                        <span className="flex h-full w-full items-center justify-center text-[11px] font-medium text-muted-foreground">
                                                                            {(guest.name || guest.email || '?').charAt(0).toUpperCase()}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <span className="font-medium text-foreground truncate max-w-[130px]">
                                                                    {guest.name}
                                                                </span>
                                                                <span className="admin-wrap-anywhere text-[11px] text-muted-foreground truncate max-w-[160px]">
                                                                    {guest.email}
                                                                </span>
                                                                {guest.readingTime && guest.readingTime > 0 ? (
                                                                    <span className="ml-auto shrink-0 rounded-[5px] bg-muted/60 px-1.5 py-0.5 text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                                                                        {formatReadingTime(guest.readingTime)}
                                                                    </span>
                                                                ) : null}
                                                            </div>
                                                        ))}
                                                        {post.guestUsers.length > 3 && (
                                                            <p className="text-[11px] text-muted-foreground tabular-nums">
                                                                +{post.guestUsers.length - 3} khách khác
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3 px-3 text-right text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                                {formatGuestAccessTime(post.lastGuestAccess)}
                                            </td>
                                            <td className="py-3 pl-3 pr-2 whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => onOpenShareDialog({ id: post._id, title: post.title })}
                                                        className="admin-touch-row-btn h-8 rounded-[7px] text-xs"
                                                    >
                                                        <Share2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                                                        Quản lý
                                                    </Button>
                                                    <Link
                                                        href={`/posts/${post._id}`}
                                                        prefetch={false}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        aria-label={`Mở truyện ${post.title} ở tab mới`}
                                                        title="Xem truyện (tab mới)"
                                                        className="admin-touch-target inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground"
                                                    >
                                                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                                                    </Link>
                                                </div>
                                            </td>
                                        </motion.tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Narrow Container Cards */}
                        <div className="admin-shares-cards">
                            {paginatedPosts.map((post, index) => (
                                <motion.article
                                    key={post._id}
                                    initial={{ opacity: 0, y: 4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{
                                        duration: 0.16,
                                        delay: Math.min(index, 6) * 0.02,
                                        ease: ADMIN_EASE_OUT,
                                    }}
                                    className="rounded-[8px] border border-border/65 bg-background/60 p-3 space-y-3 min-w-0"
                                >
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div className="relative aspect-[3/4] w-14 shrink-0 overflow-hidden rounded-[6px] border border-border/60 bg-muted/40">
                                            {post.thumbnail ? (
                                                <Image
                                                    src={getOptimizedImageUrl(post.thumbnail)}
                                                    alt={post.title}
                                                    fill
                                                    sizes="56px"
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="object-cover object-top"
                                                    unoptimized
                                                />
                                            ) : (
                                                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                                    <FileText className="w-5 h-5" aria-hidden="true" />
                                                </div>
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <AccessBadge accessType={post.accessType} />
                                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                                    {post.guestUsers.length} khách
                                                </span>
                                            </div>
                                            <p className="mt-1 line-clamp-2 text-sm font-medium text-foreground">
                                                {post.title}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">{post.author}</p>
                                            <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                                                <Clock className="w-3 h-3" aria-hidden="true" />
                                                {formatGuestAccessTime(post.lastGuestAccess)}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="rounded-[6px] border border-border/50 bg-muted/25 p-2.5 space-y-2">
                                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                                            <Users className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                                            Khách đã truy cập ({post.guestUsers.length})
                                        </p>
                                        <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                                            {post.guestUsers.map((guest, idx) => (
                                                <div
                                                    key={`${post._id}-m-${guest.email}-${idx}`}
                                                    className="flex items-center justify-between gap-2 border-b border-border/40 pb-1.5 last:border-0 last:pb-0 text-xs"
                                                >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <div className="relative h-6 w-6 shrink-0 overflow-hidden rounded-full border border-border/60 bg-muted">
                                                            {guest.avatar ? (
                                                                <Image
                                                                    src={getOptimizedImageUrl(guest.avatar)}
                                                                    alt={guest.name}
                                                                    fill
                                                                    sizes="24px"
                                                                    loading="lazy"
                                                                    decoding="async"
                                                                    className="object-cover"
                                                                    unoptimized
                                                                />
                                                            ) : (
                                                                <span className="flex h-full w-full items-center justify-center text-[11px] font-medium text-muted-foreground">
                                                                    {(guest.name || guest.email || '?').charAt(0).toUpperCase()}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="truncate font-medium text-foreground">{guest.name}</p>
                                                            <p className="admin-wrap-anywhere text-[11px] text-muted-foreground">
                                                                {guest.email}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <span className="inline-block rounded-[5px] bg-muted/70 px-1.5 py-0.5 text-[11px] text-foreground tabular-nums">
                                                            {guest.readingTime && guest.readingTime > 0
                                                                ? formatReadingTime(guest.readingTime)
                                                                : 'Khách'}
                                                        </span>
                                                        <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                                                            {formatGuestAccessTime(guest.lastAccessedAt)}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => onOpenShareDialog({ id: post._id, title: post.title })}
                                            className="admin-touch-row-btn h-9 rounded-[7px] text-xs"
                                        >
                                            <Share2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                                            Quản lý
                                        </Button>
                                        <Link
                                            href={`/posts/${post._id}`}
                                            prefetch={false}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="admin-touch-row-btn inline-flex h-9 items-center justify-center rounded-[7px] bg-muted/70 text-xs font-medium text-foreground transition-colors [@media(hover:hover)]:hover:bg-muted"
                                        >
                                            <ExternalLink className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                                            Xem truyện
                                        </Link>
                                    </div>
                                </motion.article>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {filteredSharedPosts.length > 0 && (
                <div className="border-t border-border/60 px-[var(--admin-header-px)] py-3 space-y-3">
                    <p className="text-xs text-muted-foreground tabular-nums">
                        Trang {activePage}/{totalPages} · {paginatedPosts.length}/{filteredSharedPosts.length} bộ truyện
                    </p>
                    {totalPages > 1 && (
                        <Pagination page={activePage} totalPages={totalPages} onPageChange={onPageChange} />
                    )}
                </div>
            )}
        </div>
    );
});

'use client';

import { useState, useMemo, memo, type RefObject } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import {
    FileText,
    Filter,
    Loader2,
    Pencil,
    Share2,
    Tag,
    Trash2,
    X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Pagination } from '@/components/Pagination';
import { cn, getOptimizedImageUrl } from '@/lib/utils';
import {
    ADMIN_EASE_OUT,
    ADMIN_TAP_SPRING,
    formatShortDate,
    type Post,
} from '../types';
import {
    AccessBadge,
    AdminEmptyState,
    KpiStrip,
    SearchField,
    SegmentedFilter,
} from '../components/AdminControls';

type PostAccessFilter = 'all' | 'public' | 'restricted';
type PostSortKey = 'newest' | 'oldest' | 'title-asc' | 'title-desc';

const SORT_LABELS: Record<PostSortKey, string> = {
    newest: 'Mới nhất',
    oldest: 'Cũ nhất',
    'title-asc': 'Tên A → Z',
    'title-desc': 'Tên Z → A',
};

interface PostsTabProps {
    posts: Post[];
    isLoading: boolean;
    searchQuery: string;
    onSearchChange: (val: string) => void;
    searchInputRef?: RefObject<HTMLInputElement | null>;
    availablePostTags: string[];
    onEditPost: (post: Post) => void;
    onDeletePost: (post: Post) => void;
    onOpenShareDialog: (post: { id: string; title: string }) => void;
    page: number;
    onPageChange: (page: number) => void;
    perPage: number | 'all';
    onPerPageChange: (perPage: number | 'all') => void;
}

export const PostsTab = memo(function PostsTab({
    posts,
    isLoading,
    searchQuery,
    onSearchChange,
    searchInputRef,
    availablePostTags,
    onEditPost,
    onDeletePost,
    onOpenShareDialog,
    page,
    onPageChange,
    perPage,
    onPerPageChange,
}: PostsTabProps) {
    const [accessFilter, setAccessFilter] = useState<PostAccessFilter>('all');
    const [sortBy, setSortBy] = useState<PostSortKey>('newest');
    const [showTagFilter, setShowTagFilter] = useState(false);

    const lowercaseSearch = useMemo(() => searchQuery.trim().toLowerCase(), [searchQuery]);

    const accessCounts = useMemo(() => {
        let publicCount = 0;
        let restrictedCount = 0;
        for (const p of posts) {
            if (p.accessType === 'public') publicCount += 1;
            else restrictedCount += 1;
        }
        return { publicCount, restrictedCount };
    }, [posts]);

    const kpiItems = useMemo(
        () => [
            { label: 'Tổng bài viết', value: posts.length },
            { label: 'Công khai', value: accessCounts.publicCount, tone: 'emerald' as const },
            { label: 'Hạn chế', value: accessCounts.restrictedCount, tone: 'amber' as const },
        ],
        [posts.length, accessCounts]
    );

    const indexedPosts = useMemo(
        () =>
            posts.map((post) => ({
                post,
                createdMs: new Date(post.createdAt).getTime() || 0,
                formattedDate: formatShortDate(post.createdAt),
                searchText: [
                    post.title,
                    post.author,
                    post.translator || '',
                    ...(post.tags || []),
                ]
                    .join(' ')
                    .toLowerCase(),
            })),
        [posts]
    );

    const filteredPosts = useMemo(() => {
        const matched = indexedPosts.filter(({ post, searchText }) => {
            if (accessFilter === 'public' && post.accessType !== 'public') return false;
            if (accessFilter === 'restricted' && post.accessType === 'public') return false;
            if (lowercaseSearch && !searchText.includes(lowercaseSearch)) return false;
            return true;
        });

        return [...matched].sort((a, b) => {
            if (sortBy === 'oldest') return a.createdMs - b.createdMs;
            if (sortBy === 'title-asc') return a.post.title.localeCompare(b.post.title, 'vi');
            if (sortBy === 'title-desc') return b.post.title.localeCompare(a.post.title, 'vi');
            return b.createdMs - a.createdMs;
        });
    }, [indexedPosts, accessFilter, lowercaseSearch, sortBy]);

    const totalPages = useMemo(() => {
        if (perPage === 'all') return 1;
        return Math.max(1, Math.ceil(filteredPosts.length / perPage));
    }, [filteredPosts.length, perPage]);

    const activePage = Math.min(page, totalPages);

    const paginatedPosts = useMemo(() => {
        if (perPage === 'all') return filteredPosts;
        return filteredPosts.slice((activePage - 1) * perPage, activePage * perPage);
    }, [filteredPosts, activePage, perPage]);

    const isLargeList = paginatedPosts.length > 20;
    const perPageValue = perPage === 'all' ? 'all' : String(perPage);
    const hasFilter = Boolean(lowercaseSearch) || accessFilter !== 'all';

    return (
        <div className="min-w-0">
            <KpiStrip items={kpiItems} />

            {/* Unified Toolbar */}
            <div className="admin-toolbar border-b border-border/60 flex flex-wrap items-center justify-between">
                <SearchField
                    value={searchQuery}
                    onChange={(val) => {
                        onSearchChange(val);
                        onPageChange(1);
                    }}
                    placeholder="Tìm bài viết, tác giả, dịch giả, tag..."
                    ariaLabel="Tìm kiếm bài viết"
                    inputRef={searchInputRef}
                    className="sm:max-w-xs lg:max-w-sm flex-1 min-w-[200px]"
                />

                <div className="flex flex-wrap items-center gap-2">
                    <SegmentedFilter
                        layoutId="posts-access-filter"
                        ariaLabel="Lọc theo chế độ hiển thị"
                        value={accessFilter}
                        onChange={(next) => {
                            setAccessFilter(next);
                            onPageChange(1);
                        }}
                        options={[
                            { value: 'all', label: 'Tất cả', count: posts.length },
                            { value: 'public', label: 'Công khai', count: accessCounts.publicCount },
                            { value: 'restricted', label: 'Hạn chế', count: accessCounts.restrictedCount },
                        ]}
                    />

                    <Select
                        value={sortBy}
                        onValueChange={(val) => {
                            if (val && val in SORT_LABELS) {
                                setSortBy(val as PostSortKey);
                                onPageChange(1);
                            }
                        }}
                    >
                        <SelectTrigger
                            aria-label="Sắp xếp bài viết"
                            className="h-9 min-w-[122px] rounded-[8px] border-border/80 bg-background/80 text-xs"
                        >
                            <SelectValue>{() => SORT_LABELS[sortBy]}</SelectValue>
                        </SelectTrigger>
                        <SelectContent align="end" sideOffset={6} className="z-50 rounded-[8px] border-border/80">
                            {(Object.keys(SORT_LABELS) as PostSortKey[]).map((key) => (
                                <SelectItem key={key} value={key} className="text-xs rounded-[6px]">
                                    {SORT_LABELS[key]}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    {availablePostTags.length > 0 && (
                        <Button
                            type="button"
                            variant={showTagFilter ? 'default' : 'outline'}
                            size="sm"
                            aria-expanded={showTagFilter}
                            onClick={() => setShowTagFilter((prev) => !prev)}
                            className="admin-touch-row-btn h-9 rounded-[8px] text-xs px-2.5"
                        >
                            <Filter className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                            <span>Tag</span>
                            <span
                                className={cn(
                                    'ml-1 rounded-[5px] px-1 text-[11px] tabular-nums leading-none py-0.5',
                                    showTagFilter
                                        ? 'bg-primary-foreground/20 text-primary-foreground'
                                        : 'bg-muted text-muted-foreground'
                                )}
                            >
                                {availablePostTags.length}
                            </span>
                        </Button>
                    )}
                </div>
            </div>

            {/* Collapsible Tag Filter Bar */}
            <AnimatePresence initial={false}>
                {showTagFilter && availablePostTags.length > 0 && (
                    <motion.div
                        key="posts-tag-drawer"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: ADMIN_EASE_OUT }}
                        className="overflow-hidden border-b border-border/60 bg-muted/20"
                    >
                        <div className="px-[var(--admin-header-px)] py-3 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground mr-1">
                                <Tag className="w-3 h-3" aria-hidden="true" />
                                Chọn tag:
                            </span>
                            {availablePostTags.map((tag) => {
                                const isActive = lowercaseSearch === tag;
                                return (
                                    <button
                                        key={tag}
                                        type="button"
                                        onClick={() => {
                                            onSearchChange(isActive ? '' : tag);
                                            onPageChange(1);
                                        }}
                                        className={cn(
                                            'inline-flex min-h-7 items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11px] font-medium transition-colors',
                                            isActive
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'border-border/70 bg-background/80 text-muted-foreground [@media(hover:hover)]:hover:border-primary/40 [@media(hover:hover)]:hover:text-foreground'
                                        )}
                                    >
                                        <span>#{tag}</span>
                                        {isActive && <X className="w-3 h-3" aria-hidden="true" />}
                                    </button>
                                );
                            })}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Data Surface */}
            <div className="admin-section min-w-0">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                        <Loader2 className="w-6 h-6 animate-spin mb-2.5 text-foreground/70" />
                        <p className="text-xs">Đang tải danh sách bài viết...</p>
                    </div>
                ) : filteredPosts.length === 0 ? (
                    <AdminEmptyState
                        icon={<FileText className="w-5 h-5" aria-hidden="true" />}
                        title={hasFilter ? 'Không tìm thấy bài viết phù hợp' : 'Chưa có bài viết nào'}
                        description={
                            hasFilter
                                ? 'Thử xóa bộ lọc hoặc tìm bằng từ khóa khác.'
                                : 'Nhấn "Tạo bài mới" ở góc trên để thêm bộ truyện đầu tiên.'
                        }
                        action={
                            hasFilter ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        onSearchChange('');
                                        setAccessFilter('all');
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
                    <div className="admin-cq-posts">
                        {/* Desktop / Wide Container Table */}
                        <div className="admin-posts-table overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-border/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                        <th className="py-2.5 pr-4 pl-2 font-medium">Bài viết</th>
                                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">Hiển thị</th>
                                        <th className="py-2.5 px-3 font-medium">Tác giả</th>
                                        <th className="py-2.5 px-3 font-medium whitespace-nowrap text-right">Ngày tạo</th>
                                        <th className="py-2.5 pl-3 pr-2 font-medium whitespace-nowrap text-right">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/50">
                                    {paginatedPosts.map(({ post, formattedDate }, index) => (
                                        <motion.tr
                                            key={post._id}
                                            initial={isLargeList && index >= 15 ? false : { opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{
                                                duration: 0.16,
                                                delay: Math.min(index, 6) * 0.02,
                                                ease: ADMIN_EASE_OUT,
                                            }}
                                            style={
                                                isLargeList
                                                    ? { contentVisibility: 'auto', containIntrinsicSize: '76px' }
                                                    : undefined
                                            }
                                            className="scroll-mt-32 transition-colors [@media(hover:hover)]:hover:bg-muted/35"
                                        >
                                            <td className="py-3 pr-4 pl-2 min-w-[200px]">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="relative aspect-[3/4] w-10 shrink-0 overflow-hidden rounded-[6px] border border-border/60 bg-muted/40">
                                                        {post.images[0] ? (
                                                            <Image
                                                                src={getOptimizedImageUrl(post.images[0])}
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
                                                        <p className="truncate text-sm font-medium text-foreground">
                                                            {post.title}
                                                        </p>
                                                        {post.tags && post.tags.length > 0 ? (
                                                            <div className="mt-1 flex flex-wrap gap-1">
                                                                {post.tags.slice(0, 3).map((tag) => (
                                                                    <button
                                                                        key={`${post._id}-${tag}`}
                                                                        type="button"
                                                                        onClick={() => {
                                                                            onSearchChange(tag.trim().toLowerCase());
                                                                            onPageChange(1);
                                                                        }}
                                                                        className="inline-flex min-h-5 items-center rounded-[5px] border border-border/70 bg-muted/40 px-1.5 text-[11px] text-muted-foreground transition-colors [@media(hover:hover)]:hover:border-primary/40 [@media(hover:hover)]:hover:text-foreground"
                                                                    >
                                                                        #{tag.toLowerCase()}
                                                                    </button>
                                                                ))}
                                                                {post.tags.length > 3 && (
                                                                    <span className="inline-flex min-h-5 items-center px-1 text-[11px] text-muted-foreground tabular-nums">
                                                                        +{post.tags.length - 3}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                                                                Chưa gắn tag
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <AccessBadge
                                                    accessType={post.accessType}
                                                    onClick={() => onOpenShareDialog({ id: post._id, title: post.title })}
                                                    title="Đổi quyền truy cập & chia sẻ"
                                                    ariaLabel={`Đổi quyền hiển thị cho ${post.title}`}
                                                />
                                            </td>
                                            <td className="py-3 px-3 min-w-0">
                                                <p className="truncate text-[13px] text-foreground max-w-[180px]">
                                                    {post.author}
                                                </p>
                                                {post.translator && (
                                                    <p className="truncate text-[11px] text-muted-foreground max-w-[180px]">
                                                        Dịch: {post.translator}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="py-3 px-3 text-right text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                                {formattedDate}
                                            </td>
                                            <td className="py-3 pl-3 pr-2 whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1">
                                                    <motion.button
                                                        type="button"
                                                        whileTap={{ scale: 0.92 }}
                                                        transition={ADMIN_TAP_SPRING}
                                                        onClick={() => onOpenShareDialog({ id: post._id, title: post.title })}
                                                        aria-label={`Chia sẻ ${post.title}`}
                                                        title="Chia sẻ & công khai"
                                                        className="admin-touch-target inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground"
                                                    >
                                                        <Share2 className="w-4 h-4" aria-hidden="true" />
                                                    </motion.button>
                                                    <motion.button
                                                        type="button"
                                                        whileTap={{ scale: 0.92 }}
                                                        transition={ADMIN_TAP_SPRING}
                                                        onClick={() => onEditPost(post)}
                                                        aria-label={`Chỉnh sửa ${post.title}`}
                                                        title="Chỉnh sửa"
                                                        className="admin-touch-target inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground"
                                                    >
                                                        <Pencil className="w-4 h-4" aria-hidden="true" />
                                                    </motion.button>
                                                    <motion.button
                                                        type="button"
                                                        whileTap={{ scale: 0.92 }}
                                                        transition={ADMIN_TAP_SPRING}
                                                        onClick={() => onDeletePost(post)}
                                                        aria-label={`Xóa ${post.title}`}
                                                        title="Xóa"
                                                        className="admin-touch-target inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-destructive/10 [@media(hover:hover)]:hover:text-destructive focus-visible:text-destructive"
                                                    >
                                                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                                                    </motion.button>
                                                </div>
                                            </td>
                                        </motion.tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Narrow Container Cards */}
                        <div className="admin-posts-cards">
                            {paginatedPosts.map(({ post, formattedDate }, index) => (
                                <motion.article
                                    key={post._id}
                                    initial={isLargeList && index >= 15 ? false : { opacity: 0, y: 4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{
                                        duration: 0.16,
                                        delay: Math.min(index, 6) * 0.02,
                                        ease: ADMIN_EASE_OUT,
                                    }}
                                    style={
                                        isLargeList
                                            ? { contentVisibility: 'auto', containIntrinsicSize: '160px' }
                                            : undefined
                                    }
                                    className="rounded-[8px] border border-border/65 bg-background/60 p-3 min-w-0"
                                >
                                    <div className="flex gap-3 min-w-0">
                                        <div className="relative aspect-[3/4] w-14 shrink-0 overflow-hidden rounded-[6px] border border-border/60 bg-muted/40">
                                            {post.images[0] ? (
                                                <Image
                                                    src={getOptimizedImageUrl(post.images[0])}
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
                                            <div className="flex items-center justify-between gap-2">
                                                <AccessBadge
                                                    accessType={post.accessType}
                                                    onClick={() => onOpenShareDialog({ id: post._id, title: post.title })}
                                                    ariaLabel={`Đổi quyền hiển thị cho ${post.title}`}
                                                />
                                                <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                                                    {formattedDate}
                                                </span>
                                            </div>
                                            <p className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug text-foreground">
                                                {post.title}
                                            </p>
                                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                {post.author}
                                                {post.translator ? ` · Dịch: ${post.translator}` : ''}
                                            </p>
                                            {post.tags && post.tags.length > 0 && (
                                                <div className="mt-1.5 flex flex-wrap gap-1">
                                                    {post.tags.slice(0, 3).map((tag) => (
                                                        <button
                                                            key={`${post._id}-m-${tag}`}
                                                            type="button"
                                                            onClick={() => {
                                                                onSearchChange(tag.trim().toLowerCase());
                                                                onPageChange(1);
                                                            }}
                                                            className="inline-flex min-h-6 items-center rounded-[5px] border border-border/70 bg-muted/40 px-1.5 text-[11px] text-muted-foreground"
                                                        >
                                                            #{tag.toLowerCase()}
                                                        </button>
                                                    ))}
                                                    {post.tags.length > 3 && (
                                                        <span className="inline-flex min-h-6 items-center px-1 text-[11px] text-muted-foreground tabular-nums">
                                                            +{post.tags.length - 3}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/50 pt-2.5">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => onOpenShareDialog({ id: post._id, title: post.title })}
                                            className="admin-touch-row-btn h-9 rounded-[7px] text-xs"
                                        >
                                            <Share2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                                            Chia sẻ
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => onEditPost(post)}
                                            className="admin-touch-row-btn h-9 rounded-[7px] text-xs"
                                        >
                                            <Pencil className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                                            Sửa
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => onDeletePost(post)}
                                            className="admin-touch-row-btn h-9 rounded-[7px] text-xs text-destructive border-destructive/30 [@media(hover:hover)]:hover:bg-destructive/10 [@media(hover:hover)]:hover:text-destructive"
                                        >
                                            <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                                            Xóa
                                        </Button>
                                    </div>
                                </motion.article>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Footer Bar */}
            {filteredPosts.length > 0 && (
                <div className="border-t border-border/60 px-[var(--admin-header-px)] py-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-muted-foreground tabular-nums">
                            {perPage === 'all'
                                ? `Hiển thị tất cả ${filteredPosts.length} bài viết`
                                : `Trang ${activePage}/${totalPages} · ${paginatedPosts.length}/${filteredPosts.length} bài viết`}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>Số dòng</span>
                            <Select
                                value={perPageValue}
                                onValueChange={(val) => {
                                    if (!val) return;
                                    onPerPageChange(val === 'all' ? 'all' : Number(val));
                                    onPageChange(1);
                                }}
                            >
                                <SelectTrigger
                                    aria-label="Số bài viết mỗi trang"
                                    size="sm"
                                    className="h-8 min-w-[104px] rounded-[7px] border-border/80 bg-background/80 text-xs tabular-nums"
                                >
                                    <SelectValue>
                                        {() =>
                                            perPage === 'all'
                                                ? `Tất cả (${filteredPosts.length})`
                                                : `${perPage} / trang`
                                        }
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent align="end" sideOffset={6} className="z-50 rounded-[8px]">
                                    <SelectItem value="10" className="text-xs tabular-nums">10 / trang</SelectItem>
                                    <SelectItem value="15" className="text-xs tabular-nums">15 / trang</SelectItem>
                                    <SelectItem value="30" className="text-xs tabular-nums">30 / trang</SelectItem>
                                    <SelectItem value="all" className="text-xs tabular-nums">
                                        Tất cả ({filteredPosts.length})
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    {perPage !== 'all' && totalPages > 1 && (
                        <Pagination page={activePage} totalPages={totalPages} onPageChange={onPageChange} />
                    )}
                </div>
            )}
        </div>
    );
});

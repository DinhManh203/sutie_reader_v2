'use client';

import { useMemo, memo, type RefObject } from 'react';
import { motion } from 'motion/react';
import { Check, Loader2, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ADMIN_EASE_OUT, ADMIN_TAP_SPRING } from '../types';
import { AdminEmptyState, KpiStrip, SearchField } from '../components/AdminControls';

interface TagsTabProps {
    availablePostTags: string[];
    tagCounts: Record<string, number>;
    newTagName: string;
    onNewTagNameChange: (val: string) => void;
    isCreatingTag: boolean;
    onCreateTag: (e: React.FormEvent) => void;
    editingTag: { oldName: string; newName: string } | null;
    onEditingTagChange: (val: { oldName: string; newName: string } | null) => void;
    isUpdatingTag: boolean;
    onUpdateTag: () => void;
    onDeleteTag: (tag: string) => void;
    searchQuery: string;
    onSearchChange: (val: string) => void;
    searchInputRef?: RefObject<HTMLInputElement | null>;
}

export const TagsTab = memo(function TagsTab({
    availablePostTags,
    tagCounts,
    newTagName,
    onNewTagNameChange,
    isCreatingTag,
    onCreateTag,
    editingTag,
    onEditingTagChange,
    isUpdatingTag,
    onUpdateTag,
    onDeleteTag,
    searchQuery,
    onSearchChange,
    searchInputRef,
}: TagsTabProps) {
    const lowercaseSearch = useMemo(() => searchQuery.trim().toLowerCase(), [searchQuery]);

    const stats = useMemo(() => {
        let used = 0;
        for (const tag of availablePostTags) {
            if ((tagCounts[tag] || 0) > 0) used += 1;
        }
        return {
            total: availablePostTags.length,
            used,
            unused: availablePostTags.length - used,
        };
    }, [availablePostTags, tagCounts]);

    const kpiItems = useMemo(
        () => [
            { label: 'Tổng thẻ Tag', value: stats.total },
            { label: 'Đang sử dụng', value: stats.used, tone: 'emerald' as const },
            { label: 'Chưa sử dụng', value: stats.unused, tone: stats.unused > 0 ? ('amber' as const) : ('default' as const) },
        ],
        [stats]
    );

    const filteredTagNames = useMemo(
        () => availablePostTags.filter((tag) => tag.includes(lowercaseSearch)),
        [availablePostTags, lowercaseSearch]
    );

    return (
        <div className="min-w-0">
            <KpiStrip items={kpiItems} />

            {/* Toolbar + Quick Create */}
            <div className="admin-toolbar border-b border-border/60 flex flex-wrap items-center justify-between">
                <SearchField
                    value={searchQuery}
                    onChange={onSearchChange}
                    placeholder="Tìm thẻ tag..."
                    ariaLabel="Tìm kiếm thẻ tag"
                    inputRef={searchInputRef}
                    className="sm:max-w-xs flex-1 min-w-[180px]"
                />

                <form onSubmit={onCreateTag} className="flex items-center gap-2 w-full sm:w-auto">
                    <Input
                        placeholder="Thêm tag mới..."
                        aria-label="Tên thẻ tag mới"
                        value={newTagName}
                        onChange={(e) => onNewTagNameChange(e.target.value)}
                        className="h-9 flex-1 sm:w-52 bg-background/80 border-border/80 rounded-[8px] text-base [@media(pointer:fine)]:text-sm text-foreground placeholder:text-muted-foreground"
                        disabled={isCreatingTag}
                        maxLength={30}
                    />
                    <motion.div
                        whileTap={isCreatingTag || !newTagName.trim() ? undefined : { scale: 0.96 }}
                        transition={ADMIN_TAP_SPRING}
                        className="shrink-0"
                    >
                        <Button
                            type="submit"
                            size="sm"
                            disabled={isCreatingTag || !newTagName.trim()}
                            className="admin-touch-row-btn h-9 rounded-[8px] px-3 text-xs font-medium"
                        >
                            {isCreatingTag ? (
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <>
                                    <Plus className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                                    Thêm
                                </>
                            )}
                        </Button>
                    </motion.div>
                </form>
            </div>

            {/* Intrinsic Responsive Grid */}
            <div className="admin-section min-w-0">
                {filteredTagNames.length === 0 ? (
                    <AdminEmptyState
                        icon={<Tag className="w-5 h-5" aria-hidden="true" />}
                        title={searchQuery ? 'Không tìm thấy thẻ tag phù hợp' : 'Chưa có thẻ tag nào'}
                        description={
                            searchQuery
                                ? 'Thử xóa từ khóa hoặc thêm thẻ tag mới ở thanh công cụ.'
                                : 'Tạo thẻ tag để chuẩn hóa phân loại cho toàn bộ truyện.'
                        }
                        action={
                            searchQuery ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => onSearchChange('')}
                                    className="rounded-[8px] text-xs"
                                >
                                    Xóa tìm kiếm
                                </Button>
                            ) : undefined
                        }
                    />
                ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] gap-2.5">
                        {filteredTagNames.map((tag, index) => {
                            const count = tagCounts[tag] || 0;
                            const isEditing = editingTag?.oldName === tag;

                            return (
                                <motion.article
                                    key={tag}
                                    initial={index < 18 ? { opacity: 0, y: 4 } : false}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{
                                        duration: 0.16,
                                        delay: Math.min(index, 8) * 0.015,
                                        ease: ADMIN_EASE_OUT,
                                    }}
                                    className="admin-reveal-parent scroll-mt-32 rounded-[8px] border border-border/65 bg-background/60 p-3 min-w-0 transition-colors [@media(hover:hover)]:hover:border-border [@media(hover:hover)]:hover:bg-muted/25"
                                >
                                    {isEditing && editingTag ? (
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <Input
                                                value={editingTag.newName}
                                                onChange={(e) =>
                                                    onEditingTagChange({
                                                        ...editingTag,
                                                        newName: e.target.value,
                                                    })
                                                }
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        onUpdateTag();
                                                    } else if (e.key === 'Escape') {
                                                        e.preventDefault();
                                                        onEditingTagChange(null);
                                                    }
                                                }}
                                                aria-label={`Đổi tên thẻ tag ${tag}`}
                                                className="h-9 flex-1 min-w-0 rounded-[7px] text-base [@media(pointer:fine)]:text-sm"
                                                autoFocus
                                                disabled={isUpdatingTag}
                                                maxLength={30}
                                            />
                                            <Button
                                                type="button"
                                                size="icon-sm"
                                                aria-label="Lưu tên tag"
                                                title="Lưu (Enter)"
                                                onClick={onUpdateTag}
                                                disabled={isUpdatingTag || !editingTag.newName.trim()}
                                                className="admin-touch-target h-9 w-9 shrink-0 rounded-[7px]"
                                            >
                                                {isUpdatingTag ? (
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                                ) : (
                                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                )}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label="Hủy chỉnh sửa tag"
                                                title="Hủy (Esc)"
                                                onClick={() => onEditingTagChange(null)}
                                                disabled={isUpdatingTag}
                                                className="admin-touch-target h-9 w-9 shrink-0 rounded-[7px]"
                                            >
                                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-between gap-2 min-w-0">
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    <span className="text-muted-foreground mr-0.5">#</span>
                                                    {tag}
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                                                    {count > 0 ? `${count} bài viết` : 'Chưa gắn bài nào'}
                                                </p>
                                            </div>
                                            <div className="admin-hover-reveal flex shrink-0 items-center gap-0.5">
                                                <motion.button
                                                    type="button"
                                                    whileTap={{ scale: 0.92 }}
                                                    transition={ADMIN_TAP_SPRING}
                                                    onClick={() => onEditingTagChange({ oldName: tag, newName: tag })}
                                                    aria-label={`Sửa thẻ tag ${tag}`}
                                                    title="Đổi tên tag trên toàn bộ bài viết"
                                                    className="admin-touch-target inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground"
                                                >
                                                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                                </motion.button>
                                                <motion.button
                                                    type="button"
                                                    whileTap={{ scale: 0.92 }}
                                                    transition={ADMIN_TAP_SPRING}
                                                    onClick={() => onDeleteTag(tag)}
                                                    aria-label={`Xóa thẻ tag ${tag}`}
                                                    title="Xóa tag khỏi toàn bộ bài viết"
                                                    className="admin-touch-target inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-destructive/10 [@media(hover:hover)]:hover:text-destructive focus-visible:text-destructive"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                </motion.button>
                                            </div>
                                        </div>
                                    )}
                                </motion.article>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
});

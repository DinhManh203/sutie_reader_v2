'use client';

import { useState, useMemo, memo, useEffect, useRef, type RefObject } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, HeartHandshake, Loader2, Tag, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Pagination } from '@/components/Pagination';
import {
    ADMIN_EASE_OUT,
    ADMIN_TAP_SPRING,
    formatDateTime,
    formatVnd,
    type DonationRecord,
    type DonationsSummary,
} from '../types';
import {
    AdminEmptyState,
    KpiStrip,
    SearchField,
    SegmentedFilter,
} from '../components/AdminControls';

type DonationMatchFilter = 'all' | 'matched' | 'other';
const ROWS_PER_PAGE = 12;

export interface DeleteDonationsPayload {
    ids: string[];
    totalAmount: number;
    label: string;
}

interface DonationsTabProps {
    donations: DonationRecord[];
    summary: DonationsSummary;
    isLoading: boolean;
    loadError: string | null;
    limit: number;
    onLimitChange: (limit: number) => void;
    onRequestDelete: (payload: DeleteDonationsPayload) => void;
    searchQuery: string;
    onSearchChange: (val: string) => void;
    searchInputRef?: RefObject<HTMLInputElement | null>;
}

export const DonationsTab = memo(function DonationsTab({
    donations,
    summary,
    isLoading,
    loadError,
    limit,
    onLimitChange,
    onRequestDelete,
    searchQuery,
    onSearchChange,
    searchInputRef,
}: DonationsTabProps) {
    const [matchFilter, setMatchFilter] = useState<DonationMatchFilter>('all');
    const [page, setPage] = useState(1);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const selectAllRef = useRef<HTMLInputElement | null>(null);

    const lowercaseSearch = useMemo(() => searchQuery.trim().toLowerCase(), [searchQuery]);

    const donationById = useMemo(() => {
        const map = new Map<string, DonationRecord>();
        for (const d of donations) map.set(d._id, d);
        return map;
    }, [donations]);

    // Tự động loại bỏ các ID đã bị xóa khỏi danh sách chọn hiện tại
    const activeSelectedIds = useMemo(
        () => selectedIds.filter((id) => donationById.has(id)),
        [selectedIds, donationById]
    );
    const selectedSet = useMemo(() => new Set(activeSelectedIds), [activeSelectedIds]);

    const kpiItems = useMemo(
        () => [
            { label: 'Tổng số giao dịch', value: summary.totalCount },
            {
                label: 'Tổng tiền đã nhận',
                value: formatVnd(summary.totalAmount),
                tone: 'emerald' as const,
            },
            {
                label: 'Mã hoặc từ khóa',
                value: summary.donateCount,
                hint: summary.donateAmount > 0 ? formatVnd(summary.donateAmount) : undefined,
            },
        ],
        [summary]
    );

    const counts = useMemo(() => {
        let matched = 0;
        for (const d of donations) {
            if (d.matchedKeyword) matched += 1;
        }
        return { matched, other: donations.length - matched };
    }, [donations]);

    const filteredDonations = useMemo(() => {
        return donations.filter((item) => {
            if (matchFilter === 'matched' && !item.matchedKeyword) return false;
            if (matchFilter === 'other' && item.matchedKeyword) return false;
            if (!lowercaseSearch) return true;
            const hay = [
                item.donorName || '',
                item.donorMessage || '',
                item.invoiceCode || '',
                item.note || '',
                item.gateway || '',
                String(item.amount || ''),
            ]
                .join(' ')
                .toLowerCase();
            return hay.includes(lowercaseSearch);
        });
    }, [donations, matchFilter, lowercaseSearch]);

    const totalPages = Math.max(1, Math.ceil(filteredDonations.length / ROWS_PER_PAGE));
    const activePage = Math.min(page, totalPages);

    const paginatedDonations = useMemo(
        () => filteredDonations.slice((activePage - 1) * ROWS_PER_PAGE, activePage * ROWS_PER_PAGE),
        [filteredDonations, activePage]
    );

    const allPageSelected =
        paginatedDonations.length > 0 && paginatedDonations.every((item) => selectedSet.has(item._id));
    const somePageSelected =
        paginatedDonations.some((item) => selectedSet.has(item._id)) && !allPageSelected;

    useEffect(() => {
        if (selectAllRef.current) {
            selectAllRef.current.indeterminate = somePageSelected;
        }
    }, [somePageSelected]);

    const toggleOne = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const togglePageAll = () => {
        const pageIds = paginatedDonations.map((item) => item._id);
        if (allPageSelected) {
            const pageSet = new Set(pageIds);
            setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
        } else {
            setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
        }
    };

    const selectAllFiltered = () => {
        setSelectedIds(filteredDonations.map((item) => item._id));
    };

    const triggerBulkDelete = (ids: string[], label: string) => {
        let totalAmount = 0;
        for (const id of ids) {
            const record = donationById.get(id);
            if (record) totalAmount += record.amount || 0;
        }
        onRequestDelete({ ids, totalAmount, label });
    };

    const hasFilter = Boolean(lowercaseSearch) || matchFilter !== 'all';

    return (
        <div className="min-w-0">
            <KpiStrip items={kpiItems} />

            {/* Toolbar */}
            <div className="admin-toolbar border-b border-border/60 flex flex-wrap items-center justify-between">
                <SearchField
                    value={searchQuery}
                    onChange={(val) => {
                        onSearchChange(val);
                        setPage(1);
                    }}
                    placeholder="Tìm tên, lời nhắn, mã ST…"
                    ariaLabel="Tìm giao dịch ủng hộ"
                    inputRef={searchInputRef}
                    className="sm:max-w-xs lg:max-w-sm flex-1 min-w-[200px]"
                />

                <div className="flex flex-wrap items-center gap-2">
                    <SegmentedFilter
                        layoutId="donations-match-filter"
                        ariaLabel="Lọc theo mã hóa đơn hoặc từ khóa"
                        value={matchFilter}
                        onChange={(next) => {
                            setMatchFilter(next);
                            setPage(1);
                        }}
                        options={[
                            { value: 'all', label: 'Tất cả', count: donations.length },
                            { value: 'matched', label: 'Trùng khớp', count: counts.matched },
                            { value: 'other', label: 'Khác', count: counts.other },
                        ]}
                    />

                    <Select
                        value={String(limit)}
                        onValueChange={(val) => {
                            if (!val) return;
                            onLimitChange(Number(val));
                            setPage(1);
                        }}
                    >
                        <SelectTrigger
                            aria-label="Số giao dịch gần nhất cần tải"
                            className="h-9 min-w-[116px] rounded-[8px] border-border/80 bg-background/80 text-xs tabular-nums"
                        >
                            <SelectValue>{() => `${limit} gần nhất`}</SelectValue>
                        </SelectTrigger>
                        <SelectContent align="end" sideOffset={6} className="z-50 rounded-[8px]">
                            <SelectItem value="50" className="text-xs tabular-nums">50 gần nhất</SelectItem>
                            <SelectItem value="100" className="text-xs tabular-nums">100 gần nhất</SelectItem>
                            <SelectItem value="200" className="text-xs tabular-nums">200 gần nhất</SelectItem>
                            <SelectItem value="500" className="text-xs tabular-nums">500 gần nhất</SelectItem>
                        </SelectContent>
                    </Select>

                    {filteredDonations.length > 0 && activeSelectedIds.length === 0 && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                triggerBulkDelete(
                                    filteredDonations.map((item) => item._id),
                                    hasFilter
                                        ? `${filteredDonations.length} giao dịch khớp bộ lọc`
                                        : `${filteredDonations.length} giao dịch đã tải`
                                )
                            }
                            className="admin-touch-row-btn h-9 rounded-[8px] px-2.5 text-xs text-destructive border-destructive/30 [@media(hover:hover)]:hover:bg-destructive/10 [@media(hover:hover)]:hover:text-destructive"
                        >
                            <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                            <span>{hasFilter ? 'Xóa giao dịch đã lọc' : 'Xóa giao dịch đã tải'}</span>
                        </Button>
                    )}
                </div>
            </div>

            {/* Bulk Selection Bar */}
            <AnimatePresence initial={false}>
                {activeSelectedIds.length > 0 && (
                    <motion.div
                        key="donations-bulk-bar"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.16, ease: ADMIN_EASE_OUT }}
                        className="overflow-hidden border-b border-destructive/20 bg-destructive/5"
                    >
                        <div className="px-[var(--admin-header-px)] py-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-medium text-foreground tabular-nums">
                                    Đã chọn {activeSelectedIds.length} giao dịch
                                </span>
                                {filteredDonations.length > activeSelectedIds.length && (
                                    <button
                                        type="button"
                                        onClick={selectAllFiltered}
                                        className="font-medium text-primary underline underline-offset-2 [@media(hover:hover)]:hover:opacity-80"
                                    >
                                        Chọn tất cả {filteredDonations.length} giao dịch
                                    </button>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setSelectedIds([])}
                                    className="admin-touch-row-btn h-8 rounded-[7px] px-2 text-xs"
                                >
                                    <X className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                                    Bỏ chọn
                                </Button>
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() =>
                                        triggerBulkDelete(
                                            activeSelectedIds,
                                            `${activeSelectedIds.length} giao dịch đã chọn`
                                        )
                                    }
                                    className="admin-touch-row-btn h-8 rounded-[7px] px-2.5 text-xs"
                                >
                                    <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                                    Xóa ({activeSelectedIds.length})
                                </Button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Data Surface */}
            <div className="admin-section min-w-0">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                        <Loader2 className="w-6 h-6 animate-spin mb-2.5 text-foreground/70" />
                        <p className="text-xs">Đang tải giao dịch…</p>
                    </div>
                ) : filteredDonations.length === 0 ? (
                    <AdminEmptyState
                        icon={<HeartHandshake className="w-5 h-5" aria-hidden="true" />}
                        title={
                            loadError
                                ? 'Không thể tải dữ liệu ủng hộ'
                                : hasFilter
                                    ? 'Không tìm thấy giao dịch phù hợp'
                                    : 'Chưa ghi nhận giao dịch ủng hộ nào'
                        }
                        description={
                            loadError ||
                            (hasFilter
                                ? 'Hãy xóa từ khóa hoặc chọn “Tất cả”.'
                                : 'Giao dịch nhận qua SePay sẽ hiển thị ở đây.')
                        }
                        action={
                            hasFilter ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        onSearchChange('');
                                        setMatchFilter('all');
                                        setPage(1);
                                    }}
                                    className="rounded-[8px] text-xs"
                                >
                                    Đặt lại bộ lọc
                                </Button>
                            ) : undefined
                        }
                    />
                ) : (
                    <div className="admin-cq-donations">
                        {/* Desktop Table */}
                        <div className="admin-donations-table overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-border/70 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                        <th className="w-10 py-2.5 pl-2 pr-2">
                                            <label className="admin-touch-target inline-flex items-center justify-center cursor-pointer">
                                                <input
                                                    ref={selectAllRef}
                                                    type="checkbox"
                                                    checked={allPageSelected}
                                                    onChange={togglePageAll}
                                                    aria-label="Chọn tất cả giao dịch trên trang này"
                                                    className="h-4 w-4 rounded-[4px] border-border accent-primary cursor-pointer"
                                                />
                                            </label>
                                        </th>
                                        <th className="py-2.5 pr-3 pl-1 font-medium whitespace-nowrap">Thời gian</th>
                                        <th className="py-2.5 px-3 font-medium">Người ủng hộ và lời nhắn</th>
                                        <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Số tiền</th>
                                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">Mã và cổng</th>
                                        <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Trạng thái</th>
                                        <th className="py-2.5 pl-2 pr-2 font-medium text-right whitespace-nowrap">Xóa</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/50">
                                    {paginatedDonations.map((item, index) => {
                                        const isSelected = selectedSet.has(item._id);
                                        const donorLabel = item.donorName?.trim() || 'Độc giả ẩn danh';
                                        return (
                                            <motion.tr
                                                key={item._id}
                                                initial={{ opacity: 0, y: 4 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{
                                                    duration: 0.16,
                                                    delay: Math.min(index, 6) * 0.02,
                                                    ease: ADMIN_EASE_OUT,
                                                }}
                                                className={`transition-colors ${
                                                    isSelected
                                                        ? 'bg-destructive/5'
                                                        : '[@media(hover:hover)]:hover:bg-muted/35'
                                                }`}
                                            >
                                                <td className="py-3 pl-2 pr-2">
                                                    <label className="admin-touch-target inline-flex items-center justify-center cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={isSelected}
                                                            onChange={() => toggleOne(item._id)}
                                                            aria-label={`Chọn giao dịch của ${donorLabel}`}
                                                            className="h-4 w-4 rounded-[4px] border-border accent-primary cursor-pointer"
                                                        />
                                                    </label>
                                                </td>
                                                <td className="py-3 pr-3 pl-1 text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                                                    {formatDateTime(item.receivedAt || item.createdAt)}
                                                </td>
                                                <td className="py-3 px-3 min-w-[200px]">
                                                    <p className="text-sm font-medium text-foreground truncate max-w-xs">
                                                        {donorLabel}
                                                    </p>
                                                    <p className="admin-wrap-anywhere mt-0.5 text-xs text-muted-foreground line-clamp-2 max-w-md">
                                                        {item.donorMessage?.trim() || item.note?.trim() || 'Không có lời nhắn'}
                                                    </p>
                                                </td>
                                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                                    <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                        +{formatVnd(item.amount)}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-3 whitespace-nowrap">
                                                    <div className="flex flex-col">
                                                        <span className="font-mono text-xs text-foreground">
                                                            {item.invoiceCode || '—'}
                                                        </span>
                                                        <span className="text-[11px] text-muted-foreground">
                                                            {item.gateway || item.source || 'SePay'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                                    {item.matchedKeyword ? (
                                                        <span className="inline-flex min-h-6 items-center gap-1 rounded-[6px] border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                                            Trùng khớp
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex min-h-6 items-center gap-1 rounded-[6px] border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                                            <Tag className="w-3 h-3" aria-hidden="true" />
                                                            Khác
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3 pl-2 pr-2 text-right whitespace-nowrap">
                                                    <motion.button
                                                        type="button"
                                                        whileTap={{ scale: 0.92 }}
                                                        transition={ADMIN_TAP_SPRING}
                                                        onClick={() =>
                                                            triggerBulkDelete(
                                                                [item._id],
                                                                `giao dịch của ${donorLabel}`
                                                            )
                                                        }
                                                        aria-label={`Xóa giao dịch của ${donorLabel}`}
                                                        title="Xóa giao dịch"
                                                        className="admin-touch-target inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-destructive/10 [@media(hover:hover)]:hover:text-destructive focus-visible:text-destructive"
                                                    >
                                                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                                                    </motion.button>
                                                </td>
                                            </motion.tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Narrow Container Cards */}
                        <div className="admin-donations-cards">
                            {paginatedDonations.length > 0 && (
                                <label className="inline-flex items-center gap-2 px-1 py-1 text-xs text-muted-foreground cursor-pointer w-fit">
                                    <input
                                        type="checkbox"
                                        checked={allPageSelected}
                                        onChange={togglePageAll}
                                        className="h-4 w-4 rounded-[4px] border-border accent-primary cursor-pointer"
                                    />
                                    <span>Chọn tất cả trang này ({paginatedDonations.length})</span>
                                </label>
                            )}
                            {paginatedDonations.map((item, index) => {
                                const isSelected = selectedSet.has(item._id);
                                const donorLabel = item.donorName?.trim() || 'Độc giả ẩn danh';
                                return (
                                    <motion.article
                                        key={item._id}
                                        initial={{ opacity: 0, y: 4 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{
                                            duration: 0.16,
                                            delay: Math.min(index, 6) * 0.02,
                                            ease: ADMIN_EASE_OUT,
                                        }}
                                        className={`rounded-[8px] border p-3 space-y-2 min-w-0 transition-colors ${
                                            isSelected
                                                ? 'border-destructive/40 bg-destructive/5'
                                                : 'border-border/65 bg-background/60'
                                        }`}
                                    >
                                        <div className="flex items-start gap-2.5">
                                            <label className="admin-touch-target -ml-1.5 -mt-1 inline-flex shrink-0 items-center justify-center p-1.5 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => toggleOne(item._id)}
                                                    aria-label={`Chọn giao dịch của ${donorLabel}`}
                                                    className="h-4 w-4 rounded-[4px] border-border accent-primary cursor-pointer"
                                                />
                                            </label>
                                            <div className="min-w-0 flex-1 flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-medium text-foreground">
                                                        {donorLabel}
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                                                        {formatDateTime(item.receivedAt || item.createdAt)}
                                                    </p>
                                                </div>
                                                <span className="shrink-0 text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                    +{formatVnd(item.amount)}
                                                </span>
                                            </div>
                                        </div>
                                        {(item.donorMessage?.trim() || item.note?.trim()) && (
                                            <p className="admin-wrap-anywhere text-xs text-muted-foreground">
                                                {item.donorMessage?.trim() || item.note?.trim()}
                                            </p>
                                        )}
                                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2">
                                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                                                <span className="font-mono text-[11px] text-muted-foreground">
                                                    {item.invoiceCode || '—'} · {item.gateway || item.source || 'SePay'}
                                                </span>
                                                {item.matchedKeyword ? (
                                                    <span className="inline-flex min-h-6 items-center gap-1 rounded-[6px] border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                                        Trùng khớp
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex min-h-6 items-center gap-1 rounded-[6px] border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                                        Khác
                                                    </span>
                                                )}
                                            </div>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    triggerBulkDelete(
                                                        [item._id],
                                                        `giao dịch của ${donorLabel}`
                                                    )
                                                }
                                                className="admin-touch-row-btn h-8 rounded-[7px] px-2.5 text-xs text-destructive border-destructive/30 [@media(hover:hover)]:hover:bg-destructive/10 [@media(hover:hover)]:hover:text-destructive"
                                            >
                                                <Trash2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                                                Xóa
                                            </Button>
                                        </div>
                                    </motion.article>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {filteredDonations.length > 0 && (
                <div className="border-t border-border/60 px-[var(--admin-header-px)] py-3 space-y-3">
                    <p className="text-xs text-muted-foreground tabular-nums">
                        Trang {activePage}/{totalPages} · {paginatedDonations.length}/{filteredDonations.length} giao dịch
                    </p>
                    {totalPages > 1 && (
                        <Pagination page={activePage} totalPages={totalPages} onPageChange={setPage} />
                    )}
                </div>
            )}
        </div>
    );
});

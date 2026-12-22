'use client';

import type { ReactNode, RefObject } from 'react';
import { motion } from 'motion/react';
import { Globe, Lock, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
    ADMIN_EASE_OUT,
    ADMIN_INDICATOR_SPRING,
    ADMIN_TAP_SPRING,
    type AdminKpiItem,
} from '../types';

export function KpiStrip({ items }: { items: AdminKpiItem[] }) {
    return (
        <div
            className="admin-kpi-strip border-b border-border/60 grid grid-cols-3 gap-x-4 gap-y-2"
            aria-label="Chỉ số tổng quan"
        >
            {items.map((item, idx) => (
                <motion.div
                    key={item.label}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, delay: idx * 0.025, ease: ADMIN_EASE_OUT }}
                    className={cn(
                        'min-w-0 flex flex-col justify-center',
                        idx > 0 && 'border-l border-border/50 pl-3 sm:pl-4'
                    )}
                >
                    <p className="text-[11px] font-medium text-muted-foreground truncate">
                        {item.label}
                    </p>
                    <div className="mt-0.5 flex items-baseline gap-2 min-w-0">
                        <p
                            className={cn(
                                'text-lg sm:text-xl font-semibold tracking-tight tabular-nums truncate',
                                item.tone === 'emerald' && 'text-emerald-600 dark:text-emerald-400',
                                item.tone === 'amber' && 'text-amber-600 dark:text-amber-400',
                                item.tone === 'destructive' && 'text-destructive',
                                (!item.tone || item.tone === 'default') && 'text-foreground'
                            )}
                        >
                            {item.value}
                        </p>
                        {item.hint && (
                            <span className="hidden sm:inline text-[11px] text-muted-foreground truncate">
                                {item.hint}
                            </span>
                        )}
                    </div>
                </motion.div>
            ))}
        </div>
    );
}

interface SearchFieldProps {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    inputRef?: RefObject<HTMLInputElement | null>;
    ariaLabel: string;
    className?: string;
}

export function SearchField({
    value,
    onChange,
    placeholder,
    inputRef,
    ariaLabel,
    className,
}: SearchFieldProps) {
    return (
        <div className={cn('relative w-full min-w-0', className)}>
            <span
                className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground"
                aria-hidden="true"
            >
                <Search className="w-4 h-4" />
            </span>
            <Input
                ref={inputRef}
                type="search"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                aria-label={ariaLabel}
                className="h-9 w-full pl-9 pr-14 bg-background/80 border-border/80 rounded-[8px] text-base [@media(pointer:fine)]:text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary/50 [&::-webkit-search-cancel-button]:hidden"
            />
            {value ? (
                <button
                    type="button"
                    onClick={() => {
                        onChange('');
                        inputRef?.current?.focus();
                    }}
                    aria-label="Xóa từ khóa tìm kiếm"
                    title="Xóa từ khóa"
                    className="admin-touch-target absolute inset-y-0 right-1 my-auto inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            ) : (
                <kbd
                    aria-hidden="true"
                    className="pointer-events-none hidden [@media(hover:hover)_and_(pointer:fine)]:inline-flex items-center justify-center absolute inset-y-0 right-2.5 my-auto h-5 min-w-5 rounded-[4px] border border-border/80 bg-muted/60 px-1 text-[11px] font-medium text-muted-foreground"
                >
                    /
                </kbd>
            )}
        </div>
    );
}

export interface SegmentOption<T extends string> {
    value: T;
    label: string;
    count?: number;
}

interface SegmentedFilterProps<T extends string> {
    layoutId: string;
    value: T;
    onChange: (value: T) => void;
    options: readonly SegmentOption<T>[];
    ariaLabel: string;
    className?: string;
}

export function SegmentedFilter<T extends string>({
    layoutId,
    value,
    onChange,
    options,
    ariaLabel,
    className,
}: SegmentedFilterProps<T>) {
    return (
        <div
            role="tablist"
            aria-label={ariaLabel}
            className={cn(
                'inline-flex items-center gap-0.5 rounded-[8px] border border-border/70 bg-muted/40 p-0.5 max-w-full overflow-x-auto no-scrollbar',
                className
            )}
        >
            {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                    <motion.button
                        key={opt.value}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        whileTap={{ scale: 0.97 }}
                        transition={ADMIN_TAP_SPRING}
                        onClick={() => onChange(opt.value)}
                        className={cn(
                            'admin-touch-row-btn relative inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-[6px] px-2.5 text-xs font-medium whitespace-nowrap transition-colors',
                            isSelected
                                ? 'text-primary-foreground'
                                : 'text-muted-foreground [@media(hover:hover)]:hover:text-foreground'
                        )}
                    >
                        {isSelected && (
                            <motion.span
                                layoutId={layoutId}
                                transition={ADMIN_INDICATOR_SPRING}
                                aria-hidden="true"
                                className="absolute inset-0 rounded-[6px] bg-primary shadow-xs"
                            />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1">
                            <span>{opt.label}</span>
                            {typeof opt.count === 'number' && (
                                <span
                                    className={cn(
                                        'tabular-nums text-[11px]',
                                        isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground/80'
                                    )}
                                >
                                    {opt.count}
                                </span>
                            )}
                        </span>
                    </motion.button>
                );
            })}
        </div>
    );
}

export function AccessBadge({
    accessType,
    onClick,
    title,
    ariaLabel,
}: {
    accessType?: 'restricted' | 'public';
    onClick?: () => void;
    title?: string;
    ariaLabel?: string;
}) {
    const isPublic = accessType === 'public';
    const classes = cn(
        'inline-flex min-h-6 items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors',
        isPublic
            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
            : 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400',
        onClick && '[@media(hover:hover)]:hover:opacity-80'
    );

    const content = isPublic ? (
        <>
            <Globe className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Công khai</span>
        </>
    ) : (
        <>
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Hạn chế</span>
        </>
    );

    if (onClick) {
        return (
            <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={ADMIN_TAP_SPRING}
                onClick={onClick}
                title={title}
                aria-label={ariaLabel || title}
                className={classes}
            >
                {content}
            </motion.button>
        );
    }

    return <span className={classes}>{content}</span>;
}

export function AdminEmptyState({
    icon,
    title,
    description,
    action,
}: {
    icon: ReactNode;
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center rounded-[8px] border border-dashed border-border/70 bg-muted/15 px-4 py-12 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
                {icon}
            </div>
            <p className="text-sm font-medium text-foreground">{title}</p>
            {description && (
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
            )}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

'use client';

import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import {
    ADMIN_INDICATOR_SPRING,
    ADMIN_TAP_SPRING,
    type AdminTabKey,
} from '../types';
import { ALL_ADMIN_NAV_ITEMS, type AdminNavBadgeMap } from './AdminSidebar';

interface AdminMobileTabsProps {
    activeTab: AdminTabKey;
    onTabChange: (tab: AdminTabKey) => void;
    badges: AdminNavBadgeMap;
}

export function AdminMobileTabs({ activeTab, onTabChange, badges }: AdminMobileTabsProps) {
    return (
        <nav
            className="admin-mobile-tabs border-b border-border/60 bg-card/95 backdrop-blur-md print:hidden"
            aria-label="Chuyển mục quản trị"
        >
            <div
                role="tablist"
                aria-label="Danh mục quản trị"
                className="admin-mobile-tabs-inner flex items-center gap-1 overflow-x-auto no-scrollbar px-3 py-2 snap-x snap-mandatory"
            >
                {ALL_ADMIN_NAV_ITEMS.map(({ key, label, Icon }) => {
                    const isActive = activeTab === key;
                    const badgeValue = badges[key];
                    return (
                        <motion.button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            whileTap={{ scale: 0.96 }}
                            transition={ADMIN_TAP_SPRING}
                            onClick={() => onTabChange(key)}
                            className={cn(
                                'admin-touch-row-btn relative inline-flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-[8px] px-3 text-xs font-medium whitespace-nowrap transition-colors',
                                isActive
                                    ? 'text-primary-foreground'
                                    : 'text-muted-foreground [@media(hover:hover)]:hover:bg-muted/70 [@media(hover:hover)]:hover:text-foreground'
                            )}
                        >
                            {isActive && (
                                <motion.span
                                    layoutId="admin-mobile-active-tab"
                                    transition={ADMIN_INDICATOR_SPRING}
                                    aria-hidden="true"
                                    className="absolute inset-0 rounded-[8px] bg-primary shadow-xs"
                                />
                            )}
                            <span className="relative z-10 inline-flex items-center gap-1.5">
                                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{label}</span>
                                {typeof badgeValue === 'number' && badgeValue > 0 && (
                                    <span
                                        className={cn(
                                            'rounded-[5px] px-1 py-0.5 text-[11px] leading-none tabular-nums',
                                            isActive
                                                ? 'bg-primary-foreground/20 text-primary-foreground'
                                                : 'bg-muted text-muted-foreground'
                                        )}
                                    >
                                        {badgeValue}
                                    </span>
                                )}
                            </span>
                        </motion.button>
                    );
                })}
            </div>
        </nav>
    );
}

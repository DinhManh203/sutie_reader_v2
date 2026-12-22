'use client';

import type { ComponentType } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
    FileText,
    HeartHandshake,
    Home,
    LogOut,
    Newspaper,
    Share2,
    Tag,
    User,
    Users,
} from 'lucide-react';
import { useAuth } from '@/providers/AuthContext';
import { cn, getOptimizedImageUrl } from '@/lib/utils';
import {
    ADMIN_INDICATOR_SPRING,
    ADMIN_TAP_SPRING,
    type AdminTabKey,
} from '../types';
import { SessionElapsedTime } from './SessionElapsedTime';

export interface AdminNavBadgeMap {
    posts?: number;
    tags?: number;
    shares?: number;
    users?: number;
    donations?: number;
}

interface NavItemDef {
    key: AdminTabKey;
    label: string;
    Icon: ComponentType<{ className?: string }>;
}

const CONTENT_ITEMS: readonly NavItemDef[] = [
    { key: 'posts', label: 'Bài viết', Icon: FileText },
    { key: 'tags', label: 'Thẻ Tag', Icon: Tag },
];

const OPS_ITEMS: readonly NavItemDef[] = [
    { key: 'shares', label: 'Chia sẻ', Icon: Share2 },
    { key: 'users', label: 'Người dùng', Icon: Users },
    { key: 'donations', label: 'Ủng hộ', Icon: HeartHandshake },
];

export const ALL_ADMIN_NAV_ITEMS: readonly NavItemDef[] = [...CONTENT_ITEMS, ...OPS_ITEMS];

interface AdminSidebarProps {
    activeTab: AdminTabKey;
    onTabChange: (tab: AdminTabKey) => void;
    badges: AdminNavBadgeMap;
    user: {
        name?: string;
        email: string;
        avatar?: string;
    };
}

export function AdminSidebar({ activeTab, onTabChange, badges, user }: AdminSidebarProps) {
    const { logout } = useAuth();

    const renderItem = ({ key, label, Icon }: NavItemDef) => {
        const isActive = activeTab === key;
        const badgeValue = badges[key];

        return (
            <motion.button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={label}
                title={label}
                whileTap={{ scale: 0.97 }}
                transition={ADMIN_TAP_SPRING}
                onClick={() => onTabChange(key)}
                className={cn(
                    'admin-sidebar-item admin-touch-row-btn relative flex w-full items-center gap-2.5 rounded-[8px] py-2 text-[13px] font-medium transition-colors',
                    isActive
                        ? 'text-primary-foreground'
                        : 'text-muted-foreground [@media(hover:hover)]:hover:bg-muted/70 [@media(hover:hover)]:hover:text-foreground'
                )}
            >
                {isActive && (
                    <motion.span
                        layoutId="admin-sidebar-active-tab"
                        transition={ADMIN_INDICATOR_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-[8px] bg-primary shadow-xs"
                    />
                )}
                <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="admin-sidebar-expanded-only truncate">{label}</span>
                </span>
                {typeof badgeValue === 'number' && badgeValue > 0 && (
                    <span
                        className={cn(
                            'admin-sidebar-expanded-only relative z-10 rounded-[6px] px-1.5 py-0.5 text-[11px] font-medium tabular-nums leading-none',
                            isActive
                                ? 'bg-primary-foreground/20 text-primary-foreground'
                                : 'bg-muted text-muted-foreground'
                        )}
                    >
                        {badgeValue}
                    </span>
                )}
            </motion.button>
        );
    };

    return (
        <aside className="admin-sidebar print:hidden" aria-label="Thanh điều hướng quản trị">
            <div className="px-3 pt-4 pb-3 flex items-center justify-between border-b border-border/50 mb-3">
                <Link
                    href="/"
                    prefetch={false}
                    className="admin-sidebar-expanded-flex items-baseline gap-2 px-1.5 min-w-0"
                    aria-label="Sutie — Về trang chủ"
                >
                    <span className="sutie-logo-effect relative -top-[2px] text-[22px] leading-none">Sutie</span>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Studio
                    </span>
                </Link>
                <Link
                    href="/"
                    prefetch={false}
                    className="admin-sidebar-rail-mark mx-auto h-8 w-8 items-center justify-center rounded-[8px] bg-muted/60 text-xs font-bold text-foreground"
                    title="Sutie — Về trang chủ"
                    aria-label="Về trang chủ"
                >
                    S
                </Link>
            </div>

            <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-5" role="tablist" aria-orientation="vertical" aria-label="Danh mục quản trị">
                <div className="space-y-0.5">
                    <p className="admin-sidebar-section-label px-2.5 pb-1 text-[11px] font-medium text-muted-foreground/80">
                        Nội dung
                    </p>
                    {CONTENT_ITEMS.map(renderItem)}
                </div>

                <div className="space-y-0.5">
                    <p className="admin-sidebar-section-label px-2.5 pb-1 text-[11px] font-medium text-muted-foreground/80">
                        Vận hành
                    </p>
                    {OPS_ITEMS.map(renderItem)}
                </div>

                <div className="space-y-0.5 border-t border-border/50 pt-3">
                    <p className="admin-sidebar-section-label px-2.5 pb-1 text-[11px] font-medium text-muted-foreground/80">
                        Liên kết nhanh
                    </p>
                    <Link
                        href="/products"
                        prefetch={false}
                        title="Quản lý danh sách"
                        aria-label="Quản lý danh sách"
                        className="admin-sidebar-item admin-touch-row-btn flex w-full items-center gap-2.5 rounded-[8px] py-2 text-[13px] font-medium text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-muted/70 [@media(hover:hover)]:hover:text-foreground"
                    >
                        <span className="flex items-center gap-2.5 min-w-0">
                            <Newspaper className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span className="admin-sidebar-expanded-only truncate">Quản lý danh sách</span>
                        </span>
                    </Link>
                    <Link
                        href="/"
                        prefetch={false}
                        title="Về trang chủ"
                        aria-label="Về trang chủ"
                        className="admin-sidebar-item admin-touch-row-btn flex w-full items-center gap-2.5 rounded-[8px] py-2 text-[13px] font-medium text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-muted/70 [@media(hover:hover)]:hover:text-foreground"
                    >
                        <span className="flex items-center gap-2.5 min-w-0">
                            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span className="admin-sidebar-expanded-only truncate">Trang chủ</span>
                        </span>
                    </Link>
                </div>
            </div>

            <div className="border-t border-border/50 p-2 space-y-1.5">
                <div className="admin-sidebar-footer-card flex items-center gap-2.5 rounded-[8px] bg-muted/40">
                    <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-[6px] border border-border/60 bg-background">
                        {user.avatar ? (
                            <Image
                                src={getOptimizedImageUrl(user.avatar)}
                                alt={user.name || 'Ảnh đại diện quản trị'}
                                fill
                                sizes="32px"
                                className="object-cover"
                                unoptimized
                            />
                        ) : (
                            <User className="w-4 h-4 m-2 text-muted-foreground" aria-hidden="true" />
                        )}
                    </div>
                    <div className="admin-sidebar-expanded-flex min-w-0 flex-1 flex-col">
                        <p className="truncate text-xs font-semibold text-foreground leading-tight">
                            {user.name || 'Quản trị viên'}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground leading-tight mt-0.5">
                            {user.email}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                            <SessionElapsedTime className="font-mono tabular-nums text-[11px]" />
                        </div>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => void logout()}
                    title="Đăng xuất"
                    aria-label="Đăng xuất"
                    className="admin-sidebar-item admin-touch-row-btn flex w-full items-center gap-2.5 rounded-[8px] py-1.5 text-xs font-medium text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-destructive/10 [@media(hover:hover)]:hover:text-destructive"
                >
                    <span className="flex items-center gap-2.5 min-w-0">
                        <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="admin-sidebar-expanded-only truncate">Đăng xuất</span>
                    </span>
                </button>
            </div>
        </aside>
    );
}

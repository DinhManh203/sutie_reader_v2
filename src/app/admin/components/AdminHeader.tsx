'use client';

import { motion, AnimatePresence } from 'motion/react';
import { Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
    ADMIN_EASE_OUT,
    ADMIN_TAP_SPRING,
    type AdminTabKey,
} from '../types';

const TAB_META: Record<AdminTabKey, { title: string; subtitle: string }> = {
    posts: {
        title: 'Bài viết',
        subtitle: 'Quản lý truyện, chế độ hiển thị và thẻ phân loại.',
    },
    shares: {
        title: 'Chia sẻ',
        subtitle: 'Theo dõi tài khoản khách đã đọc và quyền truy cập.',
    },
    tags: {
        title: 'Thẻ Tag',
        subtitle: 'Chuẩn hóa danh mục tag dùng chung cho toàn bộ truyện.',
    },
    users: {
        title: 'Người dùng',
        subtitle: 'Phân quyền vai trò và theo dõi tài khoản chưa xác thực.',
    },
    donations: {
        title: 'Ủng hộ',
        subtitle: 'Đối soát giao dịch VietQR / SePay và lời nhắn bạn đọc.',
    },
};

interface AdminHeaderProps {
    activeTab: AdminTabKey;
    isRefreshing: boolean;
    onRefresh: () => void;
    onCreatePost: () => void;
}

export function AdminHeader({
    activeTab,
    isRefreshing,
    onRefresh,
    onCreatePost,
}: AdminHeaderProps) {
    const meta = TAB_META[activeTab];

    return (
        <header className="admin-header z-30 flex items-center justify-between gap-2.5 border-b border-border/60 bg-card/90 backdrop-blur-md rounded-t-[8px] [@media(width>=46em)]:rounded-tl-none print:static print:border-0">
            <div className="min-w-0 flex-1">
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, y: 3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -3 }}
                        transition={{ duration: 0.14, ease: ADMIN_EASE_OUT }}
                        className="min-w-0"
                    >
                        <h1 className="admin-title truncate font-semibold tracking-tight text-foreground">
                            {meta.title}
                        </h1>
                        <p className="hidden sm:block mt-0.5 truncate text-xs text-muted-foreground">
                            {meta.subtitle}
                        </p>
                    </motion.div>
                </AnimatePresence>
            </div>

            <div className="flex shrink-0 items-center gap-2 print:hidden">
                <ThemeToggle />

                <motion.div whileTap={isRefreshing ? undefined : { scale: 0.96 }} transition={ADMIN_TAP_SPRING}>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onRefresh}
                        disabled={isRefreshing}
                        aria-label={`Làm mới dữ liệu mục ${meta.title}`}
                        title={`Làm mới ${meta.title}`}
                        className="admin-touch-row-btn h-9 rounded-[8px] px-2.5 sm:px-3 text-xs"
                    >
                        <RefreshCw
                            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''} sm:mr-1.5`}
                            aria-hidden="true"
                        />
                        <span className="hidden sm:inline">Làm mới</span>
                    </Button>
                </motion.div>

                {activeTab === 'posts' && (
                    <motion.div whileTap={{ scale: 0.96 }} transition={ADMIN_TAP_SPRING}>
                        <Button
                            type="button"
                            size="sm"
                            onClick={onCreatePost}
                            aria-label="Tạo bài viết mới"
                            className="admin-touch-row-btn h-9 rounded-[8px] px-3 sm:px-3.5 text-xs font-medium"
                        >
                            <Plus className="w-4 h-4 sm:mr-1.5" aria-hidden="true" />
                            <span className="hidden min-[380px]:inline">Tạo bài mới</span>
                        </Button>
                    </motion.div>
                )}
            </div>
        </header>
    );
}

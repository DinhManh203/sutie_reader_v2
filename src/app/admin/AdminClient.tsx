'use client';

import { useState, useEffect, useMemo, useCallback, useRef, useDeferredValue } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/providers/AuthContext';
import { notify } from '@/lib/notify';
import type { UpdatedPostPayload } from '@/components/EditPostForm';
import './admin.css';
import {
    ADMIN_EASE_OUT,
    EMPTY_DONATIONS_SUMMARY,
    EMPTY_SHARES_STATS,
    formatVnd,
    type AdminTabKey,
    type AdminUser,
    type DeletedAccountRecord,
    type DonationRecord,
    type DonationsSummary,
    type Post,
    type SharedStoryPost,
    type SharesStats,
} from './types';
import { AdminSidebar, type AdminNavBadgeMap } from './components/AdminSidebar';
import { AdminMobileTabs } from './components/AdminMobileTabs';
import { AdminHeader } from './components/AdminHeader';
import { PostsTab } from './tabs/PostsTab';

function TabLoadingFallback() {
    return (
        <div className="min-h-[340px] flex flex-col items-center justify-center px-4 py-16 text-center text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mb-2.5 text-foreground/70" />
            <p className="text-xs">Đang tải trang quản trị…</p>
        </div>
    );
}

const SharesTab = dynamic(() => import('./tabs/SharesTab').then((m) => ({ default: m.SharesTab })), {
    ssr: false,
    loading: () => <TabLoadingFallback />,
});
const UsersTab = dynamic(() => import('./tabs/UsersTab').then((m) => ({ default: m.UsersTab })), {
    ssr: false,
    loading: () => <TabLoadingFallback />,
});
const TagsTab = dynamic(() => import('./tabs/TagsTab').then((m) => ({ default: m.TagsTab })), {
    ssr: false,
    loading: () => <TabLoadingFallback />,
});
const DonationsTab = dynamic(() => import('./tabs/DonationsTab').then((m) => ({ default: m.DonationsTab })), {
    ssr: false,
    loading: () => <TabLoadingFallback />,
});

const CreatePostForm = dynamic(() => import('@/components/CreatePostForm').then((m) => ({ default: m.CreatePostForm })), { ssr: false });
const EditPostForm = dynamic(() => import('@/components/EditPostForm').then((m) => ({ default: m.EditPostForm })), { ssr: false });
const DeleteConfirmDialog = dynamic(() => import('@/components/DeleteConfirmDialog').then((m) => ({ default: m.DeleteConfirmDialog })), { ssr: false });
const ShareDialog = dynamic(() => import('@/components/ShareDialog').then((m) => ({ default: m.ShareDialog })), { ssr: false });

const CACHE_TTL_MS = 60_000;

interface AdminClientProps {
    initialPosts?: Post[];
    initialTags?: { _id: string; name: string }[];
    initialTab?: AdminTabKey;
    hasInitialData?: boolean;
}

const TAB_PANEL_LABELS: Record<AdminTabKey, string> = {
    posts: 'Nội dung mục Truyện',
    shares: 'Nội dung mục Chia sẻ',
    tags: 'Nội dung mục Thẻ',
    users: 'Nội dung mục Người dùng',
    donations: 'Nội dung mục Ủng hộ',
};

const INITIAL_SEARCH_QUERIES: Record<AdminTabKey, string> = {
    posts: '',
    shares: '',
    tags: '',
    users: '',
    donations: '',
};

export default function AdminClient({
    initialPosts = [],
    initialTags = [],
    initialTab = 'posts',
    hasInitialData = false,
}: AdminClientProps) {
    const { user, isLoading: isAuthLoading, checkAuth } = useAuth();
    const router = useRouter();

    const [hasRecheckedAuth, setHasRecheckedAuth] = useState(false);
    const isRecheckingAuth = !isAuthLoading && (!user || user.role !== 'admin') && !hasRecheckedAuth;

    useEffect(() => {
        if (!isRecheckingAuth) return;
        let cancelled = false;
        void checkAuth().finally(() => {
            if (!cancelled) setHasRecheckedAuth(true);
        });
        return () => {
            cancelled = true;
        };
    }, [isRecheckingAuth, checkAuth]);

    useEffect(() => {
        if (isAuthLoading || isRecheckingAuth) return;
        if (!user || user.role !== 'admin') {
            router.replace('/');
        }
    }, [user, isAuthLoading, isRecheckingAuth, router]);

    // Active tab + URL sync (?tab=...)
    const [activeTab, setActiveTab] = useState<AdminTabKey>(initialTab);
    const [loadedTabs, setLoadedTabs] = useState<{
        shares: boolean;
        users: boolean;
        donations: boolean;
    }>({ shares: false, users: false, donations: false });

    // Core data states
    const [posts, setPosts] = useState<Post[]>(initialPosts);
    const [isLoadingPosts, setIsLoadingPosts] = useState(!hasInitialData);

    const [sharedPosts, setSharedPosts] = useState<SharedStoryPost[]>([]);
    const [sharesStats, setSharesStats] = useState<SharesStats>(EMPTY_SHARES_STATS);
    const [isSharesLoading, setIsSharesLoading] = useState(initialTab === 'shares');

    const [usersList, setUsersList] = useState<AdminUser[]>([]);
    const [usersLoadError, setUsersLoadError] = useState<string | null>(null);
    const [isUsersLoading, setIsUsersLoading] = useState(initialTab === 'users');
    const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

    const [deletedAccounts, setDeletedAccounts] = useState<DeletedAccountRecord[]>([]);
    const [isDeletedAccountsLoading, setIsDeletedAccountsLoading] = useState(initialTab === 'users');

    const [standaloneTags, setStandaloneTags] = useState<{ _id: string; name: string }[]>(initialTags);
    const [editingTag, setEditingTag] = useState<{ oldName: string; newName: string } | null>(null);
    const [isUpdatingTag, setIsUpdatingTag] = useState(false);
    const [newTagName, setNewTagName] = useState('');
    const [isCreatingTag, setIsCreatingTag] = useState(false);

    const [donations, setDonations] = useState<DonationRecord[]>([]);
    const [donationsSummary, setDonationsSummary] = useState<DonationsSummary>(EMPTY_DONATIONS_SUMMARY);
    const [donationsLoadError, setDonationsLoadError] = useState<string | null>(null);
    const [isDonationsLoading, setIsDonationsLoading] = useState(initialTab === 'donations');
    const [donationsLimit, setDonationsLimit] = useState(50);

    // Preserved per-tab pagination/filter/search states
    const [searchQueries, setSearchQueries] = useState<Record<AdminTabKey, string>>(INITIAL_SEARCH_QUERIES);
    const activeSearchQuery = searchQueries[activeTab];
    const deferredActiveSearch = useDeferredValue(activeSearchQuery);

    const [postsPage, setPostsPage] = useState(1);
    const [postsPerPage, setPostsPerPage] = useState<number | 'all'>(15);
    const [sharesPage, setSharesPage] = useState(1);
    const [sharesAccessFilter, setSharesAccessFilter] = useState<'all' | 'restricted' | 'public'>('all');
    const [usersPage, setUsersPage] = useState(1);
    const [deletedAccountsPage, setDeletedAccountsPage] = useState(1);

    // Dialog states
    const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [selectedPost, setSelectedPost] = useState<Post | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<
        | { type: 'post'; id: string; title: string }
        | { type: 'user'; id: string; email: string }
        | { type: 'tag'; id: string; name: string }
        | { type: 'donations'; ids: string[]; label: string; totalAmount: number }
        | null
    >(null);
    const [isDeletingTarget, setIsDeletingTarget] = useState(false);
    const [resetPasswordTarget, setResetPasswordTarget] = useState<AdminUser | null>(null);
    const [isSendingResetPassword, setIsSendingResetPassword] = useState(false);
    const [selectedSharePost, setSelectedSharePost] = useState<{ id: string; title: string } | null>(null);
    const [isShareDialogOpen, setIsShareDialogOpen] = useState(false);

    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const lastFetchRef = useRef<Record<string, number>>({});
    const didSeedInitialRef = useRef(false);

    useEffect(() => {
        if (hasInitialData && !didSeedInitialRef.current) {
            didSeedInitialRef.current = true;
            const now = Date.now();
            lastFetchRef.current['posts'] = now;
            lastFetchRef.current['tags'] = now;
        }
    }, [hasInitialData]);

    const anyDialogOpen = isCreateDialogOpen || isEditOpen || Boolean(deleteTarget) || isShareDialogOpen;

    // Keyboard shortcut "/" focuses search input on active tab
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
            if (anyDialogOpen) return;
            const target = event.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable)
            ) {
                return;
            }
            event.preventDefault();
            searchInputRef.current?.focus();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [anyDialogOpen]);

    const setActiveTabSearch = useCallback(
        (value: string) => {
            setSearchQueries((prev) => ({ ...prev, [activeTab]: value }));
        },
        [activeTab]
    );

    const handleTabChange = useCallback((nextTab: AdminTabKey) => {
        if (nextTab === 'shares' && !lastFetchRef.current['shares']) {
            setIsSharesLoading(true);
        } else if (nextTab === 'users') {
            if (!lastFetchRef.current['users']) {
                setIsUsersLoading(true);
                setUsersLoadError(null);
            }
            if (!lastFetchRef.current['deletedAccounts']) {
                setIsDeletedAccountsLoading(true);
            }
        } else if (nextTab === 'donations' && !lastFetchRef.current['donations']) {
            setIsDonationsLoading(true);
            setDonationsLoadError(null);
        }

        setActiveTab(nextTab);

        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (nextTab === 'posts') {
                url.searchParams.delete('tab');
            } else {
                url.searchParams.set('tab', nextTab);
            }
            window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        }
    }, []);

    // Data fetchers with 60s on-demand cache
    const fetchPosts = useCallback(async (force = false) => {
        if (!force && lastFetchRef.current['posts'] && Date.now() - lastFetchRef.current['posts'] < CACHE_TTL_MS) {
            return;
        }
        setIsLoadingPosts(true);
        try {
            const res = await fetch('/api/posts', { credentials: 'same-origin' });
            if (res.ok) {
                const data = await res.json();
                setPosts(data);
                lastFetchRef.current['posts'] = Date.now();
            } else {
                notify.error('Không thể tải danh sách truyện.');
            }
        } catch (error) {
            console.error('Error fetching posts:', error);
            notify.error('Không thể tải truyện. Hãy kiểm tra kết nối.');
        } finally {
            setIsLoadingPosts(false);
        }
    }, []);

    const fetchTags = useCallback(async (force = false) => {
        if (!force && lastFetchRef.current['tags'] && Date.now() - lastFetchRef.current['tags'] < CACHE_TTL_MS) {
            return;
        }
        try {
            const res = await fetch('/api/tags', { credentials: 'same-origin' });
            if (res.ok) {
                const data = await res.json();
                setStandaloneTags(data);
                lastFetchRef.current['tags'] = Date.now();
            }
        } catch (error) {
            console.error('Error fetching tags:', error);
        }
    }, []);

    const fetchShares = useCallback(async (force = false) => {
        if (!force && lastFetchRef.current['shares'] && Date.now() - lastFetchRef.current['shares'] < CACHE_TTL_MS) {
            return;
        }
        setIsSharesLoading(true);
        try {
            const res = await fetch('/api/admin/shares', { credentials: 'same-origin' });
            if (res.ok) {
                const data = await res.json();
                setSharedPosts(data.posts || []);
                setSharesStats(data.stats || EMPTY_SHARES_STATS);
                setLoadedTabs((prev) => (prev.shares ? prev : { ...prev, shares: true }));
                lastFetchRef.current['shares'] = Date.now();
            } else {
                const err = await res.json().catch(() => ({}));
                notify.error(err.error || 'Không thể tải danh sách chia sẻ.');
            }
        } catch (error) {
            console.error('Error fetching shares:', error);
            notify.error('Không thể tải danh sách chia sẻ. Hãy kiểm tra kết nối.');
        } finally {
            setIsSharesLoading(false);
        }
    }, []);

    const fetchUsers = useCallback(async (force = false) => {
        if (!force && lastFetchRef.current['users'] && Date.now() - lastFetchRef.current['users'] < CACHE_TTL_MS) {
            return;
        }
        setIsUsersLoading(true);
        setUsersLoadError(null);
        try {
            const res = await fetch('/api/admin/users');
            if (res.ok) {
                const data = await res.json();
                setUsersList(data);
                setLoadedTabs((prev) => (prev.users ? prev : { ...prev, users: true }));
                lastFetchRef.current['users'] = Date.now();
                return;
            }
            const err = await res.json().catch(() => ({}));
            const msg = err?.error || 'Không thể tải danh sách người dùng.';
            setUsersLoadError(msg);
            notify.error(msg);
        } catch (error) {
            console.error('Error fetching users:', error);
            const msg = 'Không thể tải người dùng. Hãy kiểm tra kết nối.';
            setUsersLoadError(msg);
            notify.error(msg);
        } finally {
            setIsUsersLoading(false);
        }
    }, []);

    const fetchDeletedAccounts = useCallback(async (force = false) => {
        if (!force && lastFetchRef.current['deletedAccounts'] && Date.now() - lastFetchRef.current['deletedAccounts'] < CACHE_TTL_MS) {
            return;
        }
        setIsDeletedAccountsLoading(true);
        try {
            const res = await fetch('/api/admin/deleted-accounts?limit=200');
            if (res.ok) {
                const data = await res.json();
                setDeletedAccounts(data);
                lastFetchRef.current['deletedAccounts'] = Date.now();
            }
        } catch (error) {
            console.error('Error fetching deleted accounts:', error);
        } finally {
            setIsDeletedAccountsLoading(false);
        }
    }, []);

    const fetchDonations = useCallback(
        async (force = false, limitOverride?: number) => {
            const targetLimit = limitOverride ?? donationsLimit;
            const cacheKey = `donations:${targetLimit}`;
            if (!force && lastFetchRef.current[cacheKey] && Date.now() - lastFetchRef.current[cacheKey] < CACHE_TTL_MS) {
                return;
            }
            setIsDonationsLoading(true);
            setDonationsLoadError(null);
            try {
                const res = await fetch(`/api/admin/donations?limit=${targetLimit}`, { credentials: 'same-origin' });
                if (res.ok) {
                    const data = await res.json();
                    setDonations(data.donations || []);
                    setDonationsSummary(data.summary || EMPTY_DONATIONS_SUMMARY);
                    setLoadedTabs((prev) => (prev.donations ? prev : { ...prev, donations: true }));
                    lastFetchRef.current['donations'] = Date.now();
                    lastFetchRef.current[cacheKey] = Date.now();
                    return;
                }
                const err = await res.json().catch(() => ({}));
                const msg = err?.error || 'Không thể tải dữ liệu ủng hộ.';
                setDonationsLoadError(msg);
                notify.error(msg);
            } catch (error) {
                console.error('Error fetching donations:', error);
                const msg = 'Không thể tải dữ liệu ủng hộ. Hãy kiểm tra kết nối.';
                setDonationsLoadError(msg);
                notify.error(msg);
            } finally {
                setIsDonationsLoading(false);
            }
        },
        [donationsLimit]
    );

    // Load data on demand when activeTab changes (async-only setState to avoid cascading renders)
    useEffect(() => {
        if (isAuthLoading || !user || user.role !== 'admin') return;
        let cancelled = false;
        const isFresh = (key: string) =>
            Boolean(lastFetchRef.current[key] && Date.now() - lastFetchRef.current[key] < CACHE_TTL_MS);

        const loadPosts = async () => {
            if ((hasInitialData && !lastFetchRef.current['posts']) || isFresh('posts')) return;
            try {
                const res = await fetch('/api/posts', { credentials: 'same-origin' });
                if (res.ok && !cancelled) {
                    const data = await res.json();
                    if (!cancelled) {
                        setPosts(data);
                        lastFetchRef.current['posts'] = Date.now();
                    }
                }
            } catch (error) {
                console.error('Error fetching posts:', error);
            } finally {
                if (!cancelled) setIsLoadingPosts(false);
            }
        };

        const loadTags = async () => {
            if ((hasInitialData && !lastFetchRef.current['tags']) || isFresh('tags')) return;
            try {
                const res = await fetch('/api/tags', { credentials: 'same-origin' });
                if (res.ok && !cancelled) {
                    const data = await res.json();
                    if (!cancelled) {
                        setStandaloneTags(data);
                        lastFetchRef.current['tags'] = Date.now();
                    }
                }
            } catch (error) {
                console.error('Error fetching tags:', error);
            }
        };

        const loadShares = async () => {
            if (isFresh('shares')) return;
            try {
                const res = await fetch('/api/admin/shares', { credentials: 'same-origin' });
                if (res.ok && !cancelled) {
                    const data = await res.json();
                    if (!cancelled) {
                        setSharedPosts(data.posts || []);
                        setSharesStats(data.stats || EMPTY_SHARES_STATS);
                        setLoadedTabs((prev) => (prev.shares ? prev : { ...prev, shares: true }));
                        lastFetchRef.current['shares'] = Date.now();
                    }
                } else if (!cancelled) {
                    const err = await res.json().catch(() => ({}));
                    notify.error(err.error || 'Không thể tải danh sách chia sẻ.');
                }
            } catch (error) {
                console.error('Error fetching shares:', error);
                if (!cancelled) notify.error('Không thể tải danh sách chia sẻ. Hãy kiểm tra kết nối.');
            } finally {
                if (!cancelled) setIsSharesLoading(false);
            }
        };

        const loadUsers = async () => {
            if (isFresh('users')) return;
            try {
                const res = await fetch('/api/admin/users');
                if (res.ok && !cancelled) {
                    const data = await res.json();
                    if (!cancelled) {
                        setUsersList(data);
                        setUsersLoadError(null);
                        setLoadedTabs((prev) => (prev.users ? prev : { ...prev, users: true }));
                        lastFetchRef.current['users'] = Date.now();
                    }
                    return;
                }
                if (!cancelled) {
                    const err = await res.json().catch(() => ({}));
                    const msg = err?.error || 'Không thể tải danh sách người dùng.';
                    setUsersLoadError(msg);
                    notify.error(msg);
                }
            } catch (error) {
                console.error('Error fetching users:', error);
                if (!cancelled) {
                    const msg = 'Không thể tải người dùng. Hãy kiểm tra kết nối.';
                    setUsersLoadError(msg);
                    notify.error(msg);
                }
            } finally {
                if (!cancelled) setIsUsersLoading(false);
            }
        };

        const loadDeletedAccounts = async () => {
            if (isFresh('deletedAccounts')) return;
            try {
                const res = await fetch('/api/admin/deleted-accounts?limit=200');
                if (res.ok && !cancelled) {
                    const data = await res.json();
                    if (!cancelled) {
                        setDeletedAccounts(data);
                        lastFetchRef.current['deletedAccounts'] = Date.now();
                    }
                }
            } catch (error) {
                console.error('Error fetching deleted accounts:', error);
            } finally {
                if (!cancelled) setIsDeletedAccountsLoading(false);
            }
        };

        const loadDonations = async () => {
            const cacheKey = `donations:${donationsLimit}`;
            if (isFresh(cacheKey)) return;
            try {
                const res = await fetch(`/api/admin/donations?limit=${donationsLimit}`, { credentials: 'same-origin' });
                if (res.ok && !cancelled) {
                    const data = await res.json();
                    if (!cancelled) {
                        setDonations(data.donations || []);
                        setDonationsSummary(data.summary || EMPTY_DONATIONS_SUMMARY);
                        setDonationsLoadError(null);
                        setLoadedTabs((prev) => (prev.donations ? prev : { ...prev, donations: true }));
                        lastFetchRef.current['donations'] = Date.now();
                        lastFetchRef.current[cacheKey] = Date.now();
                    }
                    return;
                }
                if (!cancelled) {
                    const err = await res.json().catch(() => ({}));
                    const msg = err?.error || 'Không thể tải dữ liệu ủng hộ.';
                    setDonationsLoadError(msg);
                    notify.error(msg);
                }
            } catch (error) {
                console.error('Error fetching donations:', error);
                if (!cancelled) {
                    const msg = 'Không thể tải dữ liệu ủng hộ. Hãy kiểm tra kết nối.';
                    setDonationsLoadError(msg);
                    notify.error(msg);
                }
            } finally {
                if (!cancelled) setIsDonationsLoading(false);
            }
        };

        if (activeTab === 'posts') {
            void loadPosts();
            void loadTags();
        } else if (activeTab === 'tags') {
            void loadTags();
        } else if (activeTab === 'shares') {
            void loadShares();
        } else if (activeTab === 'users') {
            void loadUsers();
            void loadDeletedAccounts();
        } else if (activeTab === 'donations') {
            void loadDonations();
        }

        return () => {
            cancelled = true;
        };
    }, [user, isAuthLoading, activeTab, hasInitialData, donationsLimit]);

    // Computed metadata
    const availablePostTags = useMemo(() => {
        const postTags = posts.flatMap((post) => (post.tags || []).map((tag) => tag.trim().toLowerCase()).filter(Boolean));
        const standaloneNames = standaloneTags.map((t) => t.name.trim().toLowerCase()).filter(Boolean);
        return Array.from(new Set([...postTags, ...standaloneNames])).sort((a, b) => a.localeCompare(b, 'vi'));
    }, [posts, standaloneTags]);

    const availableAuthors = useMemo(() => {
        const authors = posts.map((post) => post.author?.trim()).filter(Boolean);
        return Array.from(new Set(authors)).sort((a, b) => a.localeCompare(b, 'vi'));
    }, [posts]);

    const availableTranslators = useMemo(() => {
        const translators = posts.map((post) => post.translator?.trim()).filter(Boolean) as string[];
        return Array.from(new Set(translators)).sort((a, b) => a.localeCompare(b, 'vi'));
    }, [posts]);

    const tagCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        for (const post of posts) {
            for (const tag of post.tags || []) {
                const normalized = tag.trim().toLowerCase();
                if (normalized) counts[normalized] = (counts[normalized] || 0) + 1;
            }
        }
        return counts;
    }, [posts]);

    const navBadges = useMemo<AdminNavBadgeMap>(
        () => ({
            posts: posts.length,
            tags: availablePostTags.length,
            shares: loadedTabs.shares ? sharesStats.totalStoriesWithGuests : undefined,
            users: loadedTabs.users ? usersList.length : undefined,
            donations: loadedTabs.donations ? donationsSummary.totalCount : undefined,
        }),
        [posts.length, availablePostTags.length, loadedTabs, sharesStats.totalStoriesWithGuests, usersList.length, donationsSummary.totalCount]
    );

    const isActiveRefreshing =
        activeTab === 'posts'
            ? isLoadingPosts
            : activeTab === 'shares'
                ? isSharesLoading
                : activeTab === 'users'
                    ? isUsersLoading || isDeletedAccountsLoading
                    : activeTab === 'donations'
                        ? isDonationsLoading
                        : isCreatingTag || isUpdatingTag;

    const handleHeaderRefresh = useCallback(() => {
        if (activeTab === 'posts') {
            void fetchPosts(true);
            void fetchTags(true);
        } else if (activeTab === 'shares') {
            void fetchShares(true);
        } else if (activeTab === 'users') {
            void fetchUsers(true);
            void fetchDeletedAccounts(true);
        } else if (activeTab === 'tags') {
            void fetchTags(true);
            void fetchPosts(true);
        } else if (activeTab === 'donations') {
            void fetchDonations(true);
        }
    }, [activeTab, fetchPosts, fetchTags, fetchShares, fetchUsers, fetchDeletedAccounts, fetchDonations]);

    // CRUD Handlers
    const handleEditPost = useCallback((p: Post) => {
        setSelectedPost(p);
        setIsEditOpen(true);
    }, []);

    const handleDeletePost = useCallback((post: Post) => {
        setDeleteTarget({ type: 'post', id: post._id, title: post.title });
    }, []);

    const handleOpenShareDialog = useCallback((p: { id: string; title: string }) => {
        setSelectedSharePost(p);
        setIsShareDialogOpen(true);
    }, []);

    const handleAccessTypeChange = useCallback((postId: string, nextAccessType: 'restricted' | 'public') => {
        setPosts((prev) => prev.map((p) => (p._id === postId ? { ...p, accessType: nextAccessType } : p)));
        setSharedPosts((prev) => prev.map((p) => (p._id === postId ? { ...p, accessType: nextAccessType } : p)));
        delete lastFetchRef.current['posts'];
        delete lastFetchRef.current['shares'];
    }, []);

    const handlePostCreated = useCallback(() => {
        delete lastFetchRef.current['posts'];
        void fetchPosts(true);
    }, [fetchPosts]);

    const handlePostUpdated = useCallback(
        (updatedPost?: UpdatedPostPayload | null) => {
            setIsEditOpen(false);
            setSelectedPost(null);
            if (updatedPost && updatedPost._id) {
                setPosts((prev) =>
                    prev.map((p) =>
                        p._id === updatedPost._id
                            ? {
                                  ...p,
                                  title: updatedPost.title ?? p.title,
                                  description: updatedPost.description ?? p.description,
                                  tags: updatedPost.tags ?? p.tags,
                                  author: updatedPost.author ?? p.author,
                                  translator: updatedPost.translator ?? p.translator,
                                  accessType: updatedPost.accessType ?? p.accessType,
                                  images:
                                      Array.isArray(updatedPost.images) && updatedPost.images.length > 0
                                          ? [updatedPost.images[0]]
                                          : p.images,
                              }
                            : p
                    )
                );
            }
            delete lastFetchRef.current['posts'];
            void fetchPosts(true);
        },
        [fetchPosts]
    );

    const handleDeleteUser = useCallback(
        (targetUser: AdminUser) => {
            if (targetUser.email === user?.email) {
                notify.warning('Bạn không thể xóa tài khoản của chính mình.');
                return;
            }
            setDeleteTarget({ type: 'user', id: targetUser._id, email: targetUser.email });
        },
        [user?.email]
    );

    const handleResetPassword = useCallback(
        (targetUser: AdminUser) => {
            if (targetUser.email === user?.email) {
                notify.warning('Bạn không thể gửi liên kết đặt lại mật khẩu cho chính mình.');
                return;
            }
            if (targetUser.role !== 'admin' && !targetUser.isVerified) {
                notify.warning('Người dùng cần xác thực email trước khi nhận liên kết.');
                return;
            }
            setResetPasswordTarget(targetUser);
        },
        [user?.email]
    );

    const handleConfirmResetPassword = useCallback(async () => {
        if (!resetPasswordTarget) return;
        setIsSendingResetPassword(true);
        try {
            const res = await fetch(`/api/admin/users/${resetPasswordTarget._id}/reset-password`, {
                method: 'POST',
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                if (data.passwordReset) {
                    setUsersList((prev) =>
                        prev.map((u) =>
                            u._id === resetPasswordTarget._id
                                ? { ...u, passwordReset: data.passwordReset }
                                : u
                        )
                    );
                }
                delete lastFetchRef.current['users'];
                notify.success(data.message || `Đã gửi liên kết đặt lại mật khẩu đến ${resetPasswordTarget.email}.`);
                setResetPasswordTarget(null);
            } else {
                notify.error(data.error || 'Chưa gửi được liên kết. Hãy thử lại sau.');
            }
        } catch {
            notify.error('Chưa kết nối được với máy chủ. Hãy kiểm tra kết nối mạng và thử lại.');
        } finally {
            setIsSendingResetPassword(false);
        }
    }, [resetPasswordTarget]);

    const handleChangeRole = useCallback(
        async (targetUser: AdminUser, newRole: 'guest' | 'user' | 'admin') => {
            if (targetUser.email === user?.email) {
                notify.warning('Bạn không thể tự đổi vai trò.');
                return;
            }
            setUpdatingRoleId(targetUser._id);
            try {
                const res = await fetch(`/api/admin/users/${targetUser._id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ role: newRole }),
                });
                if (res.ok) {
                    setUsersList((prev) =>
                        prev.map((u) => (u._id === targetUser._id ? { ...u, role: newRole } : u))
                    );
                    notify.success(`Đã đổi vai trò của ${targetUser.email}`);
                } else {
                    const data = await res.json().catch(() => ({}));
                    notify.error(data.error || 'Không thể đổi vai trò.');
                }
            } catch {
                notify.error('Chưa đổi được vai trò. Hãy kiểm tra kết nối.');
            } finally {
                setUpdatingRoleId(null);
            }
        },
        [user?.email]
    );

    const handleConfirmDelete = useCallback(async () => {
        if (!deleteTarget) return;
        setIsDeletingTarget(true);
        try {
            if (deleteTarget.type === 'post') {
                const res = await fetch(`/api/posts/${deleteTarget.id}`, { method: 'DELETE' });
                if (res.ok) {
                    setPosts((prev) => prev.filter((p) => p._id !== deleteTarget.id));
                    delete lastFetchRef.current['posts'];
                    notify.success('Đã xóa truyện');
                    setDeleteTarget(null);
                } else {
                    notify.error('Không thể xóa truyện.');
                }
            } else if (deleteTarget.type === 'user') {
                const res = await fetch(`/api/admin/users/${deleteTarget.id}`, { method: 'DELETE' });
                if (res.ok) {
                    setUsersList((prev) => prev.filter((u) => u._id !== deleteTarget.id));
                    delete lastFetchRef.current['users'];
                    notify.success('Đã xóa tài khoản');
                    setDeleteTarget(null);
                } else {
                    const data = await res.json().catch(() => ({}));
                    notify.error(data.error || 'Không thể xóa tài khoản.');
                }
            } else if (deleteTarget.type === 'tag') {
                const res = await fetch(`/api/tags?tag=${encodeURIComponent(deleteTarget.id)}`, { method: 'DELETE' });
                if (res.ok) {
                    await Promise.all([fetchPosts(true), fetchTags(true)]);
                    notify.success(`Đã xóa thẻ #${deleteTarget.name}`);
                    setDeleteTarget(null);
                } else {
                    const data = await res.json().catch(() => ({}));
                    notify.error(data.error || 'Không thể xóa thẻ.');
                }
            } else if (deleteTarget.type === 'donations') {
                const res = await fetch('/api/admin/donations', {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ids: deleteTarget.ids }),
                });
                if (res.ok) {
                    const data = await res.json().catch(() => ({}));
                    const idSet = new Set(deleteTarget.ids);
                    setDonations((prev) => prev.filter((item) => !idSet.has(item._id)));
                    if (data?.summary) {
                        setDonationsSummary(data.summary);
                    }
                    Object.keys(lastFetchRef.current).forEach((key) => {
                        if (key.startsWith('donations')) delete lastFetchRef.current[key];
                    });
                    notify.success(`Đã xóa ${data?.deletedCount ?? deleteTarget.ids.length} giao dịch ủng hộ`);
                    setDeleteTarget(null);
                } else {
                    const data = await res.json().catch(() => ({}));
                    notify.error(data.error || 'Không thể xóa giao dịch.');
                }
            }
        } catch (error) {
            console.error('Error deleting target:', error);
            notify.error('Không thể kết nối. Hãy thử lại.');
        } finally {
            setIsDeletingTarget(false);
        }
    }, [deleteTarget, fetchPosts, fetchTags]);

    const handleUpdateTag = useCallback(async () => {
        if (!editingTag || !editingTag.newName.trim()) return;
        if (editingTag.oldName === editingTag.newName.trim()) {
            setEditingTag(null);
            return;
        }
        setIsUpdatingTag(true);
        try {
            const res = await fetch('/api/tags', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    oldTag: editingTag.oldName,
                    newTag: editingTag.newName.trim(),
                }),
            });
            if (res.ok) {
                await Promise.all([fetchPosts(true), fetchTags(true)]);
                notify.success(`Đã đổi thẻ #${editingTag.oldName} thành #${editingTag.newName.trim()}`);
                setEditingTag(null);
            } else {
                const data = await res.json().catch(() => ({}));
                notify.error(data.error || 'Không thể đổi tên thẻ.');
            }
        } catch (error) {
            console.error('Error updating tag:', error);
            notify.error('Không thể kết nối. Hãy thử lại.');
        } finally {
            setIsUpdatingTag(false);
        }
    }, [editingTag, fetchPosts, fetchTags]);

    const handleCreateTag = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();
            const tagValue = newTagName.trim();
            if (!tagValue) return;
            setIsCreatingTag(true);
            try {
                const res = await fetch('/api/tags', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: tagValue }),
                });
                if (res.ok) {
                    setNewTagName('');
                    await fetchTags(true);
                    notify.success(`Đã tạo thẻ #${tagValue.toLowerCase()}`);
                } else {
                    const data = await res.json().catch(() => ({}));
                    notify.error(data.error || 'Không thể tạo thẻ.');
                }
            } catch (error) {
                console.error('Error creating tag:', error);
                notify.error('Không thể kết nối. Hãy thử lại.');
            } finally {
                setIsCreatingTag(false);
            }
        },
        [newTagName, fetchTags]
    );

    const handleDeleteTag = useCallback((tag: string) => {
        setDeleteTarget({ type: 'tag', id: tag, name: tag });
    }, []);

    const handleDonationsLimitChange = useCallback((nextLimit: number) => {
        if (!lastFetchRef.current[`donations:${nextLimit}`]) {
            setIsDonationsLoading(true);
            setDonationsLoadError(null);
        }
        setDonationsLimit(nextLimit);
    }, []);

    const handleRequestDeleteDonations = useCallback(
        (payload: { ids: string[]; totalAmount: number; label: string }) => {
            if (payload.ids.length === 0) return;
            setDeleteTarget({
                type: 'donations',
                ids: payload.ids,
                label: payload.label,
                totalAmount: payload.totalAmount,
            });
        },
        []
    );

    if (isAuthLoading || isRecheckingAuth || !user || user.role !== 'admin') {
        return (
            <div className="min-h-screen min-h-dvh flex items-center justify-center text-foreground">
                <Loader2 className="w-7 h-7 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="admin-root font-sans selection:bg-primary/20">
            <div className="admin-shell">
                <AdminSidebar
                    activeTab={activeTab}
                    onTabChange={handleTabChange}
                    badges={navBadges}
                    user={user}
                />

                <main id="main-content" className="flex-1 min-w-0 flex flex-col">
                    <AdminHeader
                        activeTab={activeTab}
                        isRefreshing={isActiveRefreshing}
                        onRefresh={handleHeaderRefresh}
                        onCreatePost={() => setIsCreateDialogOpen(true)}
                    />

                    <AdminMobileTabs
                        activeTab={activeTab}
                        onTabChange={handleTabChange}
                        badges={navBadges}
                    />

                    <div className="flex-1 min-w-0" role="tabpanel" aria-label={TAB_PANEL_LABELS[activeTab]}>
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                                key={activeTab}
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: ADMIN_EASE_OUT } }}
                                exit={{ opacity: 0, y: -3, transition: { duration: 0.1, ease: ADMIN_EASE_OUT } }}
                                className="min-w-0"
                            >
                                {activeTab === 'posts' && (
                                    <PostsTab
                                        posts={posts}
                                        isLoading={isLoadingPosts}
                                        searchQuery={activeTab === 'posts' ? deferredActiveSearch : ''}
                                        onSearchChange={setActiveTabSearch}
                                        searchInputRef={searchInputRef}
                                        availablePostTags={availablePostTags}
                                        onEditPost={handleEditPost}
                                        onDeletePost={handleDeletePost}
                                        onOpenShareDialog={handleOpenShareDialog}
                                        page={postsPage}
                                        onPageChange={setPostsPage}
                                        perPage={postsPerPage}
                                        onPerPageChange={setPostsPerPage}
                                    />
                                )}

                                {activeTab === 'shares' && (
                                    <SharesTab
                                        sharedPosts={sharedPosts}
                                        stats={sharesStats}
                                        isLoading={isSharesLoading}
                                        searchQuery={activeTab === 'shares' ? deferredActiveSearch : ''}
                                        onSearchChange={setActiveTabSearch}
                                        searchInputRef={searchInputRef}
                                        onOpenShareDialog={handleOpenShareDialog}
                                        page={sharesPage}
                                        onPageChange={setSharesPage}
                                        accessFilter={sharesAccessFilter}
                                        onAccessFilterChange={setSharesAccessFilter}
                                    />
                                )}

                                {activeTab === 'tags' && (
                                    <TagsTab
                                        availablePostTags={availablePostTags}
                                        tagCounts={tagCounts}
                                        newTagName={newTagName}
                                        onNewTagNameChange={setNewTagName}
                                        isCreatingTag={isCreatingTag}
                                        onCreateTag={handleCreateTag}
                                        editingTag={editingTag}
                                        onEditingTagChange={setEditingTag}
                                        isUpdatingTag={isUpdatingTag}
                                        onUpdateTag={handleUpdateTag}
                                        onDeleteTag={handleDeleteTag}
                                        searchQuery={activeTab === 'tags' ? deferredActiveSearch : ''}
                                        onSearchChange={setActiveTabSearch}
                                        searchInputRef={searchInputRef}
                                    />
                                )}

                                {activeTab === 'users' && (
                                    <UsersTab
                                        currentUserEmail={user.email}
                                        usersList={usersList}
                                        isUsersLoading={isUsersLoading}
                                        usersLoadError={usersLoadError}
                                        updatingRoleId={updatingRoleId}
                                        resettingPasswordId={isSendingResetPassword ? (resetPasswordTarget?._id ?? null) : null}
                                        onChangeRole={handleChangeRole}
                                        onResetPassword={handleResetPassword}
                                        onDeleteUser={handleDeleteUser}
                                        deletedAccounts={deletedAccounts}
                                        isDeletedAccountsLoading={isDeletedAccountsLoading}
                                        searchQuery={activeTab === 'users' ? deferredActiveSearch : ''}
                                        onSearchChange={setActiveTabSearch}
                                        searchInputRef={searchInputRef}
                                        usersPage={usersPage}
                                        onUsersPageChange={setUsersPage}
                                        deletedAccountsPage={deletedAccountsPage}
                                        onDeletedAccountsPageChange={setDeletedAccountsPage}
                                    />
                                )}

                                {activeTab === 'donations' && (
                                    <DonationsTab
                                        donations={donations}
                                        summary={donationsSummary}
                                        isLoading={isDonationsLoading}
                                        loadError={donationsLoadError}
                                        limit={donationsLimit}
                                        onLimitChange={handleDonationsLimitChange}
                                        onRequestDelete={handleRequestDeleteDonations}
                                        searchQuery={activeTab === 'donations' ? deferredActiveSearch : ''}
                                        onSearchChange={setActiveTabSearch}
                                        searchInputRef={searchInputRef}
                                    />
                                )}
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </main>
            </div>

            {/* Dialogs */}
            {isCreateDialogOpen && (
                <CreatePostForm
                    open={isCreateDialogOpen}
                    onOpenChange={setIsCreateDialogOpen}
                    onPostCreated={handlePostCreated}
                    availableTags={availablePostTags}
                    availableAuthors={availableAuthors}
                    availableTranslators={availableTranslators}
                />
            )}
            {selectedPost && isEditOpen && (
                <EditPostForm
                    post={selectedPost}
                    open={isEditOpen}
                    onOpenChange={(open) => {
                        setIsEditOpen(open);
                        if (!open) setSelectedPost(null);
                    }}
                    onPostUpdated={handlePostUpdated}
                    availableTags={availablePostTags}
                />
            )}
            {deleteTarget && (
                <DeleteConfirmDialog
                    open={!!deleteTarget}
                    onOpenChange={(open) => {
                        if (!open && !isDeletingTarget) setDeleteTarget(null);
                    }}
                    onConfirm={handleConfirmDelete}
                    isLoading={isDeletingTarget}
                    title={
                        deleteTarget.type === 'user'
                            ? 'Xóa tài khoản?'
                            : deleteTarget.type === 'post'
                                ? 'Xóa truyện?'
                                : deleteTarget.type === 'donations'
                                    ? 'Xóa giao dịch ủng hộ?'
                                    : 'Xóa thẻ?'
                    }
                    description={
                        deleteTarget.type === 'user'
                            ? `Xóa tài khoản ${deleteTarget.email} và các dấu trang đã lưu? Bạn không thể hoàn tác thao tác này.`
                            : deleteTarget.type === 'post'
                                ? `Xóa truyện “${deleteTarget.title}”? Bạn không thể hoàn tác thao tác này.`
                                : deleteTarget.type === 'donations'
                                    ? `Xóa ${deleteTarget.label} với tổng số tiền ${formatVnd(deleteTarget.totalAmount)}? Hóa đơn sẽ mất liên kết với giao dịch nhưng vẫn giữ trạng thái đã thanh toán. Bạn không thể hoàn tác thao tác này.`
                                    : `Xóa thẻ #${deleteTarget.name} và gỡ thẻ khỏi ${tagCounts[deleteTarget.name] || 0} truyện? Bạn không thể hoàn tác thao tác này.`
                    }
                    confirmLabel={isDeletingTarget ? 'Đang xóa…' : 'Xóa'}
                />
            )}
            {resetPasswordTarget && (
                <DeleteConfirmDialog
                    open={!!resetPasswordTarget}
                    onOpenChange={(open) => {
                        if (!open && !isSendingResetPassword) setResetPasswordTarget(null);
                    }}
                    onConfirm={handleConfirmResetPassword}
                    isLoading={isSendingResetPassword}
                    icon="key"
                    confirmVariant="default"
                    title="Gửi liên kết đặt lại mật khẩu?"
                    description={
                        <>
                            Gửi đến <strong className="font-medium text-foreground [overflow-wrap:anywhere]">{resetPasswordTarget.email}</strong>
                            <span className="mt-2 block">
                                Liên kết chỉ dùng được một lần và hết hạn sau 30 phút.
                                Mật khẩu hiện tại vẫn có hiệu lực cho đến khi người dùng lưu mật khẩu mới.
                            </span>
                        </>
                    }
                    confirmLabel={isSendingResetPassword ? 'Đang gửi…' : 'Gửi email'}
                />
            )}
            {selectedSharePost && isShareDialogOpen && (
                <ShareDialog
                    open={isShareDialogOpen}
                    onOpenChange={(open) => {
                        setIsShareDialogOpen(open);
                        if (!open) {
                            setSelectedSharePost(null);
                            if (loadedTabs.shares) {
                                void fetchShares(true);
                            }
                        }
                    }}
                    postId={selectedSharePost.id}
                    postTitle={selectedSharePost.title}
                    onAccessTypeChange={handleAccessTypeChange}
                />
            )}
        </div>
    );
}

'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ThemeToggle } from '@/components/ThemeToggle';
import {
  AnimatedUser,
  AnimatedLogIn,
  AnimatedLogOut,
  AnimatedDashboard,
  AnimatedMail,
  AnimatedNewspaper,
  AnimatedHome,
  AnimatedHeart,
  AnimateIcon,
} from '@/components/animate-ui/icons/AnimateIcon';
import { X, Menu } from 'lucide-react';
import { useAuth } from '@/providers/AuthContext';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import { ScrollProgressProvider, ScrollProgress } from '@/components/animate-ui/primitives/animate/scroll-progress';

const AuthDialog = dynamic(() => import('@/components/AuthDialog').then(m => ({ default: m.AuthDialog })), { ssr: false });
const ProfileDialog = dynamic(() => import('@/components/ProfileDialog').then(m => ({ default: m.ProfileDialog })), { ssr: false });

const APPLE_EASE = [0.16, 1, 0.3, 1] as const;
const INDICATOR_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

export function SiteNav() {
  const { user, logout, isAdmin } = useAuth();
  const pathname = usePathname();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthDialogOpen, setIsAuthDialogOpen] = useState(false);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);
  
  const profileButtonRef = useRef<HTMLButtonElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const isPostReaderPage = pathname.startsWith('/posts/');
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  const isHomeGuest = pathname === '/' && !user;
  const showProfileMenu = Boolean(user && isProfileMenuOpen);

  const navItems = [
    { href: '/', label: 'Trang chủ', Icon: AnimatedHome },
    ...(isAdmin ? [{ href: '/products', label: 'Quản lý danh sách', Icon: AnimatedNewspaper }] : []),
    { href: '/contact', label: 'Liên hệ', Icon: AnimatedMail },
    { href: '/donate', label: 'Ủng hộ', Icon: AnimatedHeart },
  ];

  useEffect(() => {
    if (!showProfileMenu) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (profileButtonRef.current?.contains(target) || profileMenuRef.current?.contains(target)) return;
      setIsProfileMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [showProfileMenu]);

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.classList.add('overflow-hidden');
    } else {
      document.body.classList.remove('overflow-hidden');
    }
    return () => document.body.classList.remove('overflow-hidden');
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsMobileMenuOpen(false));
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  if (isPostReaderPage || isHomeGuest || isAdminPage) return null;

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 w-full h-14 bg-card/90 md:bg-card/80 backdrop-blur-md border-b border-border shadow-xs transition-colors duration-200 transform-gpu [transform:translateZ(0)]">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between px-4 sm:px-6 lg:px-8">
          
          {/* Logo / Brand */}
          <Link href="/" prefetch={false} className="sutie-logo-link flex items-center gap-2 h-full select-none" aria-label="Sutie Trang chủ">
            <motion.span
              whileTap={{ scale: 0.96 }}
              transition={INDICATOR_SPRING}
              className="sutie-logo-effect relative -top-[4px] inline-block leading-none text-[22px] sm:text-[24px] tracking-wide"
            >
              Sutie
            </motion.span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Điều hướng chính">
            {navItems.map(({ href, label }) => {
              const isActive = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1 text-xs font-bold tracking-wide uppercase transition-colors hover:text-primary ${isActive ? 'text-primary' : 'text-muted-foreground'}`}
                >
                  <motion.span
                    whileTap={{ scale: 0.95 }}
                    transition={INDICATOR_SPRING}
                    className="inline-block"
                  >
                    {label}
                  </motion.span>
                  {isActive && (
                    <motion.span
                      layoutId="sitenav-active-indicator"
                      aria-hidden="true"
                      transition={INDICATOR_SPRING}
                      className="absolute -bottom-0.5 left-0 right-0 h-[2px] rounded-full bg-primary"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Action Area (Auth, Theme, Mobile Toggle) */}
          <div className="flex items-center gap-2 sm:gap-4">
            
            {/* Theme Toggle */}
            <ThemeToggle />

            {/* Profile / Auth Controls */}
            {user ? (
              <div className="relative">
                <motion.button
                  ref={profileButtonRef}
                  whileTap={{ scale: 0.93 }}
                  transition={INDICATOR_SPRING}
                  onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                  aria-expanded={showProfileMenu}
                  aria-haspopup="menu"
                  className="w-8 h-8 rounded-full overflow-hidden border border-border hover:border-primary transition-colors flex items-center justify-center cursor-pointer bg-secondary"
                >
                  {user.avatar ? (
                    <Image src={user.avatar} alt={user.name} width={32} height={32} className="w-full h-full object-cover" unoptimized />
                  ) : (
                    <AnimatedUser className="w-4 h-4 text-primary" />
                  )}
                </motion.button>

                {/* Profile Dropdown Menu */}
                <AnimatePresence>
                  {showProfileMenu && (
                    <motion.div
                      key="profile-menu"
                      ref={profileMenuRef}
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.97 }}
                      transition={{ duration: 0.18, ease: APPLE_EASE }}
                      className="absolute right-0 mt-2 origin-top-right bg-background border border-border rounded-[8px] shadow-2xl p-2 min-w-[240px] z-50"
                    >
                      <div className="px-3 py-2 border-b border-border mb-2">
                        <p className="text-xs font-black text-foreground truncate tracking-tight">{user.name}</p>
                        <p className="text-[10px] text-muted-foreground truncate font-medium">{user.email}</p>
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        transition={INDICATOR_SPRING}
                        onClick={() => { setIsProfileMenuOpen(false); setIsProfileDialogOpen(true); }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-[8px] text-xs font-bold text-foreground hover:bg-muted transition-colors mb-1 cursor-pointer bg-transparent border-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <AnimatedUser className="w-4 h-4" />
                        <span>Hồ sơ cá nhân</span>
                      </motion.button>
                      {isAdmin && (
                        <Link
                          href="/admin"
                          prefetch={false}
                          onClick={() => setIsProfileMenuOpen(false)}
                          className="w-full flex items-center gap-3 px-3 py-2 rounded-[8px] text-xs font-bold text-foreground hover:bg-muted transition-colors mb-1 active:scale-[0.98]"
                        >
                          <AnimatedDashboard className="w-4 h-4" />
                          <span>Quản trị</span>
                        </Link>
                      )}
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        transition={INDICATOR_SPRING}
                        onClick={() => { setIsProfileMenuOpen(false); logout(); }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-[8px] text-xs font-bold text-destructive hover:bg-destructive/10 transition-colors mt-1 border-t border-border cursor-pointer bg-transparent text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <AnimatedLogOut className="w-4 h-4 text-destructive" />
                        <span>Đăng xuất</span>
                      </motion.button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <motion.button
                whileTap={{ scale: 0.92 }}
                transition={INDICATOR_SPRING}
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsAuthDialogOpen(true);
                }}
                className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-dashed border-primary/50 text-primary hover:text-primary-foreground hover:bg-primary hover:border-primary transition-colors cursor-pointer bg-transparent hover:animate-pulse animate-infinite"
                title="Đăng nhập"
                aria-label="Đăng nhập"
              >
                <AnimatedLogIn className="w-4 h-4" />
              </motion.button>
            )}

            {/* Mobile Menu Toggle Button */}
            <motion.button
              whileTap={{ scale: 0.92 }}
              transition={INDICATOR_SPRING}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-expanded={isMobileMenuOpen}
              className="w-8 h-8 flex md:hidden items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer bg-transparent"
              aria-label="Toggle Navigation Menu"
            >
              <AnimatePresence mode="wait" initial={false}>
                {isMobileMenuOpen ? (
                  <motion.span
                    key="menu-close"
                    initial={{ opacity: 0, scale: 0.8, rotate: -45 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.8, rotate: 45 }}
                    transition={{ duration: 0.15, ease: APPLE_EASE }}
                    className="inline-flex items-center justify-center"
                  >
                    <AnimateIcon icon={X} animation="rotate" className="w-4 h-4" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="menu-open"
                    initial={{ opacity: 0, scale: 0.8, rotate: 45 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.8, rotate: -45 }}
                    transition={{ duration: 0.15, ease: APPLE_EASE }}
                    className="inline-flex items-center justify-center"
                  >
                    <AnimateIcon icon={Menu} animation="rotate" className="w-4 h-4" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>

          </div>
        </div>
        <ScrollProgressProvider global>
          <ScrollProgress mode="scaleX" className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-primary z-50 origin-left" />
        </ScrollProgressProvider>
      </header>

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            key="mobile-drawer"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: APPLE_EASE }}
            data-lenis-prevent=""
            className="fixed inset-0 top-14 z-40 md:hidden bg-background/95 backdrop-blur-md flex flex-col p-6 overflow-y-auto"
          >
            <nav className="flex flex-col gap-4 mt-6" aria-label="Điều hướng di động">
              {navItems.map(({ href, label, Icon }, idx) => {
                const isActive = pathname === href;
                return (
                  <motion.div
                    key={href}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    transition={{ duration: 0.2, delay: idx * 0.03, ease: APPLE_EASE }}
                    whileTap={{ scale: 0.985 }}
                  >
                    <Link
                      href={href}
                      prefetch={false}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-[8px] text-sm font-bold border transition-colors ${isActive ? 'border-primary bg-secondary/30 text-primary' : 'border-border bg-card text-foreground'}`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{label}</span>
                    </Link>
                  </motion.div>
                );
              })}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {isAuthDialogOpen && (
        <AuthDialog open={isAuthDialogOpen} onOpenChange={setIsAuthDialogOpen} showCloseButton={true} />
      )}
      {user && isProfileDialogOpen && (
        <ProfileDialog open={isProfileDialogOpen} onOpenChange={setIsProfileDialogOpen} />
      )}
    </>
  );
}

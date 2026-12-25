'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Menu as AnimatedMenu } from '@animate-ui/react/primitives/base-ui/menu';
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthDialogOpen, setIsAuthDialogOpen] = useState(false);
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);

  const isPostReaderPage = pathname.startsWith('/posts/');
  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  const isHomeGuest = pathname === '/' && !user;

  const roleLabel =
    user?.role === 'admin'
      ? 'Quản trị viên'
      : user?.role === 'user'
        ? 'Thành viên'
        : 'Khách';

  const navItems = [
    { href: '/', label: 'Trang chủ', Icon: AnimatedHome },
    ...(isAdmin ? [{ href: '/products', label: 'Quản lý truyện', Icon: AnimatedNewspaper }] : []),
    { href: '/contact', label: 'Liên hệ', Icon: AnimatedMail },
    { href: '/donate', label: 'Ủng hộ', Icon: AnimatedHeart },
  ];

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.classList.add('overflow-hidden');
    } else {
      document.body.classList.remove('overflow-hidden');
    }
    return () => document.body.classList.remove('overflow-hidden');
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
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
          <Link href="/" prefetch={false} className="sutie-logo-link flex items-center gap-2 h-full select-none" aria-label="Sutie Reader – Trang chủ">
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
              <AnimatedMenu.Root>
                <AnimatedMenu.Trigger
                  aria-label="Trình đơn tài khoản"
                  className="w-8 h-8 rounded-full overflow-hidden border border-border bg-secondary flex items-center justify-center cursor-pointer transition-[border-color,box-shadow,transform] duration-150 hover:border-primary/70 active:scale-[0.93] data-[popup-open]:border-primary data-[popup-open]:ring-2 data-[popup-open]:ring-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  {user.avatar ? (
                    <Image src={user.avatar} alt={user.name} width={32} height={32} className="w-full h-full object-cover" unoptimized />
                  ) : (
                    <AnimatedUser className="w-4 h-4 text-primary" />
                  )}
                </AnimatedMenu.Trigger>

                <AnimatedMenu.Portal>
                  <AnimatedMenu.Positioner
                    side="bottom"
                    align="end"
                    sideOffset={8}
                    collisionPadding={12}
                    className="z-50"
                  >
                    <AnimatedMenu.Popup
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      exitTransition={{ duration: 0.12, ease: APPLE_EASE }}
                      className="w-[248px] max-w-[calc(100vw-24px)] origin-top-right rounded-[12px] border border-border/80 bg-popover/95 p-1.5 shadow-2xl backdrop-blur-md outline-none"
                    >
                      <AnimatedMenu.Group>
                        <div className="flex items-center gap-2.5 px-2.5 py-2">
                          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-border/70 bg-secondary flex items-center justify-center">
                            {user.avatar ? (
                              <Image src={user.avatar} alt={user.name} width={36} height={36} className="h-full w-full object-cover" unoptimized />
                            ) : (
                              <AnimatedUser className="w-4 h-4 text-primary" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold leading-tight text-foreground">
                              {user.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground leading-tight">
                              {user.email}
                            </p>
                            <span className="mt-1 inline-flex rounded-[5px] bg-muted px-1.5 py-0.5 text-[11px] font-medium leading-none text-muted-foreground">
                              {roleLabel}
                            </span>
                          </div>
                        </div>
                      </AnimatedMenu.Group>

                      <AnimatedMenu.Separator className="my-1 h-px bg-border/70" />

                      <AnimatedMenu.Group>
                        <AnimatedMenu.Item
                          onClick={() => setIsProfileDialogOpen(true)}
                          className="relative flex w-full cursor-pointer select-none items-center rounded-[8px] px-2.5 py-2 text-[13px] font-medium text-foreground outline-none transition-colors data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                        >
                          <span className="relative z-10 flex items-center gap-2.5">
                            <AnimatedUser className="w-4 h-4 shrink-0 text-muted-foreground" />
                            <span>Hồ sơ cá nhân</span>
                          </span>
                        </AnimatedMenu.Item>

                        {isAdmin && (
                          <AnimatedMenu.LinkItem
                            render={<Link href="/admin" prefetch={false} />}
                            className="relative flex w-full cursor-pointer select-none items-center rounded-[8px] px-2.5 py-2 text-[13px] font-medium text-foreground outline-none transition-colors data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                          >
                            <span className="relative z-10 flex items-center gap-2.5">
                              <AnimatedDashboard className="w-4 h-4 shrink-0 text-muted-foreground" />
                              <span>Quản trị</span>
                            </span>
                          </AnimatedMenu.LinkItem>
                        )}
                      </AnimatedMenu.Group>

                      <AnimatedMenu.Separator className="my-1 h-px bg-border/70" />

                      <AnimatedMenu.Group>
                        <AnimatedMenu.Item
                          onClick={() => logout()}
                          className="relative flex w-full cursor-pointer select-none items-center rounded-[8px] px-2.5 py-2 text-[13px] font-medium text-destructive outline-none transition-colors data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive"
                        >
                          <span className="relative z-10 flex items-center gap-2.5">
                            <AnimatedLogOut className="w-4 h-4 shrink-0 text-destructive" />
                            <span>Đăng xuất</span>
                          </span>
                        </AnimatedMenu.Item>
                      </AnimatedMenu.Group>
                    </AnimatedMenu.Popup>
                  </AnimatedMenu.Positioner>
                </AnimatedMenu.Portal>
              </AnimatedMenu.Root>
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
              aria-label="Mở hoặc đóng trình đơn"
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
          <ScrollProgress mode="scaleX" className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2.5px] bg-primary z-50 origin-left" />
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
            <nav className="flex flex-col gap-4 mt-6" aria-label="Điều hướng trên điện thoại">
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

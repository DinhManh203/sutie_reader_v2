'use client';

import { usePathname } from 'next/navigation';
import { GravityStarsBackground } from '@/components/animate-ui/backgrounds/gravity-stars';

/**
 * Chỉ vẽ nền sao 60fps ở các trang ngoài trình đọc truyện và trang quản trị
 * để tiết kiệm CPU/GPU và pin khi đọc chương dài hoặc thao tác bảng dữ liệu.
 */
export function RouteAwareStars() {
  const pathname = usePathname();
  if (pathname.startsWith('/posts/') || pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      aria-hidden="true"
    >
      <GravityStarsBackground
        globalPointer
        starsCount={70}
        starsSize={1.8}
        starsOpacity={0.65}
        glowIntensity={8}
        glowAnimation="ease"
        movementSpeed={0.25}
        mouseInfluence={120}
        mouseGravity="attract"
        gravityStrength={60}
        className="text-foreground/80 dark:text-foreground/90"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/0 via-background/0 to-background/35 dark:to-background/55" />
    </div>
  );
}

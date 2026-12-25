'use client';

import Link from 'next/link';
import { motion } from 'motion/react';

const APPLE_EASE = [0.16, 1, 0.3, 1] as const;

export function Footer() {
  return (
    <motion.footer
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.28, ease: APPLE_EASE }}
      className="mt-12 py-8 px-4 sm:px-6 lg:px-8 border-t border-border bg-card/30 w-full"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <div className="flex items-center gap-2 text-primary justify-center sm:justify-start">
          <span className="text-sm font-bold text-foreground">Sutie Reader</span>
        </div>
        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} Lubu. Bảo lưu mọi quyền.
        </p>
        <div className="flex gap-6 text-xs text-muted-foreground justify-center sm:justify-end">
          <Link href="/" prefetch={false} className="hover:text-primary transition-colors font-semibold">
            <motion.span whileTap={{ scale: 0.96 }} className="inline-block">
              Trang chủ
            </motion.span>
          </Link>
          <Link href="/contact" prefetch={false} className="hover:text-primary transition-colors font-semibold">
            <motion.span whileTap={{ scale: 0.96 }} className="inline-block">
              Liên hệ
            </motion.span>
          </Link>
          <Link href="/donate" prefetch={false} className="hover:text-primary transition-colors font-semibold">
            <motion.span whileTap={{ scale: 0.96 }} className="inline-block">
              Ủng hộ
            </motion.span>
          </Link>
        </div>
      </div>
    </motion.footer>
  );
}

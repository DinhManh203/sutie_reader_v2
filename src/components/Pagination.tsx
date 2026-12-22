'use client';

import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getPageItems } from '@/lib/pagination';

const APPLE_EASE = [0.16, 1, 0.3, 1] as const;
const INDICATOR_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Hiện ô "Đi tới trang" khi số trang lớn hơn ngưỡng này (mặc định 7). */
  jumpThreshold?: number;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  jumpThreshold = 7,
  className,
}: PaginationProps) {
  const [jumpValue, setJumpValue] = useState('');
  const jumpId = useId();
  const activeLayoutId = `pagination-active-${jumpId}`;

  if (totalPages <= 1) return null;

  const current = Math.min(Math.max(1, page), totalPages);
  const items = getPageItems(current, totalPages);

  const goTo = (target: number) => {
    const next = Math.min(Math.max(1, target), totalPages);
    if (next !== current) onPageChange(next);
  };

  const submitJump = () => {
    const parsed = parseInt(jumpValue, 10);
    if (!Number.isNaN(parsed)) goTo(parsed);
    setJumpValue('');
  };

  return (
    <motion.nav
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: APPLE_EASE }}
      aria-label="Phân trang"
      className={cn('flex flex-col items-center gap-3', className)}
    >
      <div className="flex items-center justify-center gap-1">
        <motion.div
          whileTap={current === 1 ? undefined : { scale: 0.92 }}
          transition={INDICATOR_SPRING}
          className="hidden sm:inline-flex"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Trang đầu"
            title="Trang đầu"
            onClick={() => goTo(1)}
            disabled={current === 1}
          >
            <ChevronsLeft />
          </Button>
        </motion.div>
        <motion.div
          whileTap={current === 1 ? undefined : { scale: 0.92 }}
          transition={INDICATOR_SPRING}
          className="inline-flex"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Trang trước"
            title="Trang trước"
            onClick={() => goTo(current - 1)}
            disabled={current === 1}
          >
            <ChevronLeft />
          </Button>
        </motion.div>

        {items.map((item) =>
          typeof item === 'number' ? (
            <motion.div
              key={item}
              whileTap={item === current ? undefined : { scale: 0.92 }}
              transition={INDICATOR_SPRING}
              className="relative inline-flex"
            >
              {item === current && (
                <motion.span
                  layoutId={activeLayoutId}
                  aria-hidden="true"
                  transition={INDICATOR_SPRING}
                  className="absolute inset-0 rounded-[8px] bg-primary shadow-xs pointer-events-none"
                />
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Trang ${item}`}
                aria-current={item === current ? 'page' : undefined}
                className={cn(
                  'relative z-10 tabular-nums transition-colors',
                  item === current &&
                    'pointer-events-none text-primary-foreground hover:bg-transparent hover:text-primary-foreground dark:hover:bg-transparent'
                )}
                onClick={() => goTo(item)}
              >
                {item}
              </Button>
            </motion.div>
          ) : (
            <span
              key={item}
              aria-hidden="true"
              className="flex size-8 items-center justify-center text-sm text-muted-foreground select-none"
            >
              …
            </span>
          )
        )}

        <motion.div
          whileTap={current === totalPages ? undefined : { scale: 0.92 }}
          transition={INDICATOR_SPRING}
          className="inline-flex"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Trang sau"
            title="Trang sau"
            onClick={() => goTo(current + 1)}
            disabled={current === totalPages}
          >
            <ChevronRight />
          </Button>
        </motion.div>
        <motion.div
          whileTap={current === totalPages ? undefined : { scale: 0.92 }}
          transition={INDICATOR_SPRING}
          className="hidden sm:inline-flex"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Trang cuối"
            title="Trang cuối"
            onClick={() => goTo(totalPages)}
            disabled={current === totalPages}
          >
            <ChevronsRight />
          </Button>
        </motion.div>
      </div>

      {totalPages > jumpThreshold && (
        <form
          className="flex items-center gap-2 text-xs text-muted-foreground"
          onSubmit={(e) => {
            e.preventDefault();
            submitJump();
          }}
        >
          <label htmlFor={jumpId}>Đi tới trang</label>
          <input
            id={jumpId}
            type="number"
            inputMode="numeric"
            min={1}
            max={totalPages}
            value={jumpValue}
            onChange={(e) => setJumpValue(e.target.value)}
            placeholder={`1-${totalPages}`}
            className="h-8 w-20 rounded-[8px] border border-border bg-background px-2 text-center text-base [@media(pointer:fine)]:text-xs tabular-nums text-foreground focus:outline-none focus:ring-1 focus:ring-primary [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <motion.div
            whileTap={jumpValue === '' ? undefined : { scale: 0.95 }}
            transition={INDICATOR_SPRING}
            className="inline-flex"
          >
            <Button type="submit" variant="outline" size="sm" disabled={jumpValue === ''}>
              Đi
            </Button>
          </motion.div>
        </form>
      )}
    </motion.nav>
  );
}

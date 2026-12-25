'use client';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const APPLE_EASE = [0.16, 1, 0.3, 1] as const;
const TACTILE_SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

interface DeleteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isLoading?: boolean;
  title?: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'destructive' | 'default';
  icon?: 'warning' | 'key';
}
export function DeleteConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  isLoading = false,
  title = 'Xóa mục này?',
  description,
  confirmLabel = 'Xóa',
  cancelLabel = 'Hủy',
  confirmVariant = 'destructive',
  icon = 'warning',
}: DeleteConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md rounded-[8px] border border-border shadow-2xl dark:shadow-primary/20"
      >
        <DialogHeader className="space-y-3">
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={TACTILE_SPRING}
            className="w-11 h-11 rounded-[8px] bg-secondary dark:bg-primary/25 text-primary flex items-center justify-center border border-border dark:border-primary/35"
          >
            {icon === 'key' ? <KeyRound className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.03, ease: APPLE_EASE }}
            className="space-y-2"
          >
            <DialogTitle className="text-xl font-medium text-foreground">
              {title}
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-foreground/70 dark:text-foreground/80">
              {description}
            </DialogDescription>
          </motion.div>
        </DialogHeader>
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.06, ease: APPLE_EASE }}
          className="flex items-center justify-end gap-2 pt-2"
        >
          <motion.div whileTap={isLoading ? undefined : { scale: 0.96 }} transition={TACTILE_SPRING}>
            <Button
              type="button"
              variant="outline"
              className="rounded-[8px]"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              {cancelLabel}
            </Button>
          </motion.div>
          <motion.div whileTap={isLoading ? undefined : { scale: 0.96 }} transition={TACTILE_SPRING}>
            <Button
              type="button"
              variant={confirmVariant}
              className="rounded-[8px]"
              onClick={onConfirm}
              disabled={isLoading}
            >
              {confirmLabel}
            </Button>
          </motion.div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}


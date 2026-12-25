'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const INTRO_URL = 'https://project-su.vercel.app/';
const APPLE_EASE = [0.16, 1, 0.3, 1] as const;

function getPasswordStrength(value: string): number {
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value) || /[^A-Za-z0-9]/.test(value)) score += 1;
  return score;
}

const STRENGTH_LABELS = ['Rất yếu', 'Yếu', 'Trung bình', 'Khá', 'Mạnh'] as const;
const STRENGTH_COLORS = [
  'bg-transparent',
  'bg-red-500',
  'bg-orange-500',
  'bg-yellow-500',
  'bg-emerald-500',
] as const;

export default function ResetPasswordClient({
  token,
  isValid,
}: {
  token: string;
  isValid: boolean;
}) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const strength = getPasswordStrength(password);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (!password) {
      setError('Vui lòng nhập mật khẩu mới.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu cần ít nhất 6 ký tự.');
      return;
    }
    if (password.length > 72) {
      setError('Mật khẩu tối đa 72 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận chưa khớp.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Không thể đặt lại mật khẩu. Hãy thử lại.');
        return;
      }
      setIsSuccess(true);
      setPassword('');
      setConfirmPassword('');
    } catch {
      setError('Chưa kết nối được máy chủ. Hãy kiểm tra mạng và thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      id="main-content"
      className="min-h-dvh flex items-center justify-center px-4 pt-20 pb-12 relative overflow-hidden"
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: APPLE_EASE }}
        className="w-full max-w-md rounded-2xl border border-border/80 bg-card/85 backdrop-blur-md p-6 sm:p-8 shadow-xl"
      >
        {!isValid ? (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-destructive/25 bg-destructive/10 text-destructive">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground text-balance">
                Liên kết không hợp lệ hoặc đã hết hạn
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Liên kết đặt lại mật khẩu chỉ có hiệu lực trong 30 phút và dùng được một lần.
                Vui lòng liên hệ quản trị viên để nhận liên kết mới.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
              <Link
                href="/contact"
                className={cn(buttonVariants({ variant: 'default' }), 'rounded-[10px]')}
              >
                Liên hệ quản trị viên
              </Link>
              <Link
                href="/"
                className={cn(buttonVariants({ variant: 'outline' }), 'rounded-[10px]')}
              >
                Về trang chủ
              </Link>
            </div>
          </div>
        ) : isSuccess ? (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground">
                Đã cập nhật mật khẩu mới
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Các phiên đăng nhập cũ đã được đăng xuất để bảo vệ tài khoản của bạn.
                Bạn có thể đăng nhập lại ngay bằng mật khẩu mới.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pt-1">
              <Link
                href="/"
                className={cn(buttonVariants({ variant: 'default' }), 'w-full rounded-[10px]')}
              >
                Về trang chủ để đăng nhập
              </Link>
              <a
                href={INTRO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  'w-full rounded-[10px] gap-1.5'
                )}
              >
                <span>Khám phá Sutie Reader</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-secondary text-primary">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground">
                Đặt lại mật khẩu
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Nhập mật khẩu mới cho tài khoản Sutie Reader của bạn (6–72 ký tự).
              </p>
            </div>

            {error && (
              <p
                role="alert"
                aria-live="assertive"
                className="rounded-[10px] border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 text-center"
              >
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} noValidate autoComplete="off" className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="reset-new-password"
                  className="block text-xs font-medium text-foreground"
                >
                  Mật khẩu mới
                </label>
                <div className="relative">
                  <Lock
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    id="reset-new-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Ít nhất 6 ký tự"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    disabled={isSubmitting}
                    className="pl-10 pr-10 bg-background/80"
                    required
                  />
                  {password.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                      aria-pressed={showPassword}
                      className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>

                {password.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="flex gap-1.5 h-1.5">
                      {[1, 2, 3, 4].map((level) => (
                        <div
                          key={level}
                          className="flex-1 overflow-hidden rounded-full bg-muted"
                        >
                          <div
                            className={cn(
                              'h-full transition-all duration-200',
                              strength >= level ? STRENGTH_COLORS[strength] : 'w-0'
                            )}
                          />
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] font-medium text-right text-muted-foreground">
                      {STRENGTH_LABELS[strength]}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-xs font-medium text-foreground"
                >
                  Xác nhận mật khẩu mới
                </label>
                <div className="relative">
                  <Lock
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    id="reset-confirm-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    disabled={isSubmitting}
                    className="pl-10 pr-10 bg-background/80"
                    required
                  />
                  {confirmPassword.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'
                      }
                      aria-pressed={showConfirmPassword}
                      className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 rounded-[10px] font-medium"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                    Đang cập nhật…
                  </>
                ) : (
                  'Lưu mật khẩu mới'
                )}
              </Button>
            </form>

            <div className="border-t border-border/60 pt-4 text-center text-xs text-muted-foreground">
              <span>Trang chủ Sutie Reader: </span>
              <a
                href={INTRO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
              >
                {INTRO_URL}
              </a>
            </div>
          </div>
        )}
      </motion.div>
    </main>
  );
}

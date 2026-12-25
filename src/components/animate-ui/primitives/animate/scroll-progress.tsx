'use client';

import * as React from 'react';
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  type MotionValue,
  type HTMLMotionProps,
  type SpringOptions,
} from 'motion/react';

import { Slot, type WithAsChild } from '@/components/animate-ui/primitives/animate/slot';
import { getStrictContext } from '@/lib/get-strict-context';
import { useMotionValueState } from '@/hooks/use-motion-value-state';

type ScrollProgressDirection = 'horizontal' | 'vertical';

type ScrollProgressContextType = {
  containerRef: React.RefObject<HTMLDivElement | null>;
  progress: MotionValue<number>;
  scale: MotionValue<number>;
  visibility: MotionValue<number>;
  direction: ScrollProgressDirection;
  global: boolean;
};

const [LocalScrollProgressProvider, useScrollProgress] =
  getStrictContext<ScrollProgressContextType>('ScrollProgressContext');

type ScrollProgressProviderProps = {
  children: React.ReactNode;
  global?: boolean;
  transition?: SpringOptions;
  direction?: ScrollProgressDirection;
};

function ScrollProgressProvider({
  global = false,
  transition = { stiffness: 250, damping: 40, bounce: 0 },
  direction = 'vertical',
  ...props
}: ScrollProgressProviderProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const maxScrollRef = React.useRef(0);

  const { scrollYProgress, scrollXProgress } = useScroll(
    global ? undefined : { container: containerRef },
  );

  const progress = direction === 'vertical' ? scrollYProgress : scrollXProgress;
  const scale = useSpring(progress, transition);
  const visibility = useMotionValue(global ? 0 : 1);

  React.useEffect(() => {
    if (!global) return;

    const getScrollTop = () =>
      typeof window !== 'undefined'
        ? (window.scrollY || document.documentElement.scrollTop || 0)
        : 0;

    const syncVisibilityAndScale = () => {
      const scrollTop = getScrollTop();
      const maxScroll = maxScrollRef.current;

      if (maxScroll <= 1 || scrollTop <= 1) {
        progress.set(0);
        scale.jump(0);
        visibility.set(0);
      } else {
        progress.set(Math.min(Math.max(scrollTop / maxScroll, 0), 1));
        visibility.set(1);
      }
    };

    // Đo lại giới hạn cuộn khi mount/resize/đổi chiều cao nội dung để tránh vạch trắng ở đầu trang hoặc trang ngắn
    const measureBoundaries = () => {
      if (typeof document === 'undefined' || typeof window === 'undefined') return;
      const scrollHeight = Math.max(
        document.documentElement.scrollHeight || 0,
        document.body?.scrollHeight || 0,
      );
      maxScrollRef.current = Math.max(0, scrollHeight - window.innerHeight);
      syncVisibilityAndScale();
    };

    measureBoundaries();
    const rafId = window.requestAnimationFrame(measureBoundaries);
    const timer = window.setTimeout(measureBoundaries, 150);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measureBoundaries)
        : null;
    if (resizeObserver) {
      resizeObserver.observe(document.documentElement);
      if (document.body) resizeObserver.observe(document.body);
    }

    const unsubscribeProgress = progress.on('change', () => {
      if (maxScrollRef.current <= 1 || getScrollTop() <= 1) {
        scale.jump(0);
        visibility.set(0);
      }
    });

    window.addEventListener('resize', measureBoundaries, { passive: true });
    window.addEventListener('scroll', syncVisibilityAndScale, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      resizeObserver?.disconnect();
      unsubscribeProgress();
      window.removeEventListener('resize', measureBoundaries);
      window.removeEventListener('scroll', syncVisibilityAndScale);
    };
  }, [global, progress, scale, visibility]);

  return (
    <LocalScrollProgressProvider
      value={{
        containerRef,
        progress,
        scale,
        visibility,
        direction,
        global,
      }}
      {...props}
    />
  );
}

type ScrollProgressMode = 'width' | 'height' | 'scaleY' | 'scaleX';

type ScrollProgressProps = WithAsChild<
  HTMLMotionProps<'div'> & {
    mode?: ScrollProgressMode;
  }
>;

type ScrollProgressBaseProps = Omit<ScrollProgressProps, 'mode'>;

function renderScrollProgress({
  style,
  mode,
  direction,
  global,
  value,
  visibility,
  asChild = false,
  children,
  ...motionProps
}: ScrollProgressBaseProps & {
  mode: ScrollProgressMode;
  direction: ScrollProgressDirection;
  global: boolean;
  value: MotionValue<number> | string;
  visibility: MotionValue<number>;
}) {
  const progressProps = {
    'data-slot': 'scroll-progress',
    'data-direction': direction,
    'data-mode': mode,
    'data-global': global,
    style: {
      [mode]: value,
      opacity: visibility,
      ...style,
    },
    ...motionProps,
  };

  if (asChild) {
    return <Slot {...progressProps}>{children as React.ReactElement}</Slot>;
  }

  return <motion.div {...progressProps}>{children}</motion.div>;
}

function ScrollProgressDimension({
  mode,
  ...props
}: ScrollProgressBaseProps & { mode: 'width' | 'height' }) {
  const { scale, visibility, direction, global } = useScrollProgress();
  const widthOrHeightValue = useMotionValueState(scale);
  return renderScrollProgress({
    ...props,
    mode,
    direction,
    global,
    value: `${widthOrHeightValue * 100}%`,
    visibility,
  });
}

function ScrollProgressTransform({
  mode,
  ...props
}: ScrollProgressBaseProps & { mode: 'scaleX' | 'scaleY' }) {
  const { scale, visibility, direction, global } = useScrollProgress();
  return renderScrollProgress({
    ...props,
    mode,
    direction,
    global,
    value: scale,
    visibility,
  });
}

function ScrollProgress({ mode = 'width', ...props }: ScrollProgressProps) {
  if (mode === 'width' || mode === 'height') {
    return <ScrollProgressDimension mode={mode} {...(props as ScrollProgressBaseProps)} />;
  }

  return <ScrollProgressTransform mode={mode} {...(props as ScrollProgressBaseProps)} />;
}

type ScrollProgressContainerProps = WithAsChild<HTMLMotionProps<'div'>>;

function ScrollProgressContainer({
  ref,
  asChild = false,
  ...props
}: ScrollProgressContainerProps) {
  const { containerRef, direction, global } = useScrollProgress();
  const { children, ...motionProps } = props;

  React.useImperativeHandle(ref, () => containerRef.current as HTMLDivElement);

  const containerProps = {
    ref: containerRef,
    'data-slot': 'scroll-progress-container',
    'data-direction': direction,
    'data-global': global,
    ...motionProps,
  };

  if (asChild) {
    return <Slot {...containerProps}>{children as React.ReactElement}</Slot>;
  }

  return (
    <motion.div {...containerProps}>{children}</motion.div>
  );
}

export {
  ScrollProgressProvider,
  ScrollProgress,
  ScrollProgressContainer,
  useScrollProgress,
  type ScrollProgressProviderProps,
  type ScrollProgressProps,
  type ScrollProgressContainerProps,
  type ScrollProgressDirection,
  type ScrollProgressMode,
  type ScrollProgressContextType,
};

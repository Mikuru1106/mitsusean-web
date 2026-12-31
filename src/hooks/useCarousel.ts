import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, TouchEvent as ReactTouchEvent } from 'react';

export interface Carousel {
  index: number;
  setIndex: (i: number) => void;
  next: () => void;
  prev: () => void;
  /** 键盘 / 触摸事件绑定，直接展开到目标元素上 */
  handlers: {
    onKeyDown: (e: ReactKeyboardEvent) => void;
    onTouchStart: (e: ReactTouchEvent) => void;
    onTouchEnd: (e: ReactTouchEvent) => void;
  };
}

/**
 * 通用轮播：左右切换 + 键盘 ←→ + 触摸滑动。
 * 精选轮播与图片预览共用索引和键盘逻辑。
 */
export function useCarousel(length: number, initial = 0): Carousel {
  const safeLength = Math.max(length, 1);
  const [index, setIndexRaw] = useState(initial);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // 数据变化（切换分类等）后收敛到合法范围
  useEffect(() => {
    setIndexRaw((i) => (i >= safeLength ? 0 : i));
  }, [safeLength]);

  const setIndex = useCallback(
    (i: number) => setIndexRaw(((i % safeLength) + safeLength) % safeLength),
    [safeLength],
  );

  const next = useCallback(() => setIndexRaw((i) => (i + 1) % safeLength), [safeLength]);
  const prev = useCallback(() => setIndexRaw((i) => (i - 1 + safeLength) % safeLength), [safeLength]);

  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      }
    },
    [next, prev],
  );

  const onTouchStart = useCallback((e: ReactTouchEvent) => {
    touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, []);

  const onTouchEnd = useCallback(
    (e: ReactTouchEvent) => {
      if (!touch.current || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touch.current.x;
      const dy = e.changedTouches[0].clientY - touch.current.y;
      touch.current = null;
      if (Math.abs(dx) < Math.max(40, Math.abs(dy))) return;
      if (dx < 0) next();
      else prev();
    },
    [next, prev],
  );

  return {
    index,
    setIndex,
    next,
    prev,
    handlers: { onKeyDown, onTouchStart, onTouchEnd },
  };
}

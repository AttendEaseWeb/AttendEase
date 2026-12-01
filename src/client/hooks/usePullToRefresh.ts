import { useRef, useState } from "react";

// Minimal pull-to-refresh. Spread `handlers` on a scrollable container; call
// `onRefresh` once when pulled past `threshold` at scrollTop 0. No-op otherwise.
export function usePullToRefresh(
  onRefresh: () => void | Promise<void>,
  threshold = 70,
) {
  const startY = useRef(0);
  const active = useRef(false);
  const [distance, setDistance] = useState(0);

  const reset = () => {
    active.current = false;
    setDistance(0);
  };

  const handlers = {
    onTouchStart: (e: React.TouchEvent) => {
      const scrollTop = document.scrollingElement?.scrollTop ?? window.scrollY;
      if (scrollTop <= 0) {
        startY.current = e.touches[0].clientY;
        active.current = true;
      }
    },
    onTouchMove: (e: React.TouchEvent) => {
      if (!active.current) return;
      const d = e.touches[0].clientY - startY.current;
      if (d > 0) setDistance(Math.min(d, threshold * 1.5));
    },
    onTouchEnd: async () => {
      if (active.current && distance >= threshold) {
        await onRefresh();
      }
      reset();
    },
  };

  return { distance, pulling: active.current && distance > 0, handlers };
}

import { useEffect, useState } from "react";

/** True once the main scroll container has scrolled past `threshold` (iOS large-title collapse). */
export function useScrollCollapsed(threshold = 24) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    const el = document.getElementById("main-scroll-container");
    if (!el) return;
    const onScroll = () => setIsCollapsed(el.scrollTop > threshold);
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [threshold]);

  return isCollapsed;
}

/** True while scrolling downward past `topThreshold`; uses cumulative hysteresis + cooldown to avoid jitter. */
export function useScrollDirection(resetKey?: string, topThreshold = 24) {
  const [isScrollingDown, setIsScrollingDown] = useState(false);

  useEffect(() => {
    setIsScrollingDown(false);
  }, [resetKey]);

  useEffect(() => {
    const el = document.getElementById("main-scroll-container");
    if (!el) return;

    let lastY = Math.max(0, el.scrollTop);
    let anchorY = lastY;
    let lastDir: 1 | -1 | 0 = 0;
    let lastToggleAt = 0;

    const onScroll = () => {
      const currentY = Math.max(0, el.scrollTop);
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const step = currentY - lastY;
      lastY = currentY;

      if (currentY <= topThreshold) {
        anchorY = currentY;
        lastDir = 0;
        setIsScrollingDown(false);
        return;
      }

      if (maxScroll > 0 && currentY >= maxScroll - 4) {
        anchorY = currentY;
        return;
      }

      if (step === 0) return;
      const dir: 1 | -1 = step > 0 ? 1 : -1;
      if (dir !== lastDir) {
        anchorY = currentY - step;
        lastDir = dir;
      }

      const cumulative = currentY - anchorY;
      const now = performance.now();

      if (dir === 1 && cumulative >= 16) {
        if (now - lastToggleAt > 180) {
          setIsScrollingDown(true);
          lastToggleAt = now;
        }
        anchorY = currentY;
      } else if (dir === -1 && cumulative <= -16) {
        if (now - lastToggleAt > 180) {
          setIsScrollingDown(false);
          lastToggleAt = now;
        }
        anchorY = currentY;
      }
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [topThreshold, resetKey]);

  return isScrollingDown;
}

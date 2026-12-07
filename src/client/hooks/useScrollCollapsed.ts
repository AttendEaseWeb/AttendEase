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

/** True while scrolling downward past `topThreshold`; resets at top, on upward scroll, or when `resetKey` changes. */
export function useScrollDirection(resetKey?: string, topThreshold = 24) {
  const [isScrollingDown, setIsScrollingDown] = useState(false);

  useEffect(() => {
    setIsScrollingDown(false);
  }, [resetKey]);

  useEffect(() => {
    const el = document.getElementById("main-scroll-container");
    if (!el) return;
    let lastY = el.scrollTop;

    const onScroll = () => {
      const currentY = el.scrollTop;
      const delta = currentY - lastY;

      if (currentY <= topThreshold) {
        setIsScrollingDown(false);
      } else if (delta > 6) {
        setIsScrollingDown(true);
      } else if (delta < -6) {
        setIsScrollingDown(false);
      }

      lastY = currentY;
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [topThreshold, resetKey]);

  return isScrollingDown;
}

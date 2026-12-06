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

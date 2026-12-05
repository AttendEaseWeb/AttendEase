import { useCallback, useEffect, useRef, useState } from "react";

// Screen Wake Lock. Keeps the screen awake while `active` (e.g. taking
// attendance). No-op where unsupported (`navigator.wakeLock`). Re-acquires on
// returning to a visible tab. Released on inactive/unmount.
export function useWakeLock(active: boolean) {
  const sentinel = useRef<WakeLockSentinel | null>(null);
  const [isActive, setIsActive] = useState(false);
  const supported =
    typeof navigator !== "undefined" && "wakeLock" in navigator;

  const request = useCallback(async () => {
    if (!supported) return;
    try {
      sentinel.current = await navigator.wakeLock.request("screen");
      setIsActive(!sentinel.current.released);
      sentinel.current.addEventListener("release", () => setIsActive(false));
    } catch {
      setIsActive(false);
    }
  }, [supported]);

  const release = useCallback(async () => {
    const current = sentinel.current;
    sentinel.current = null;
    try {
      await current?.release();
    } catch {
      // ignore
    }
    setIsActive(false);
  }, []);

  useEffect(() => {
    if (active) void request();
    else void release();
    return () => {
      void release();
    };
  }, [active, request, release]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && active && !sentinel.current) {
        void request();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [active, request]);

  return { supported, isActive };
}

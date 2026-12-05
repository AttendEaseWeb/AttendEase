// App Badging API. Sets a numeric badge on the installed PWA icon. No-op
// where unsupported. `navigator.setAppBadge`/`clearAppBadge`.
type BadgingNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export function isAppBadgeSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof (navigator as BadgingNavigator).setAppBadge === "function"
  );
}

export function setAppBadge(count: number): void {
  if (!isAppBadgeSupported()) return;
  const nav = navigator as BadgingNavigator;
  try {
    if (count > 0) void nav.setAppBadge?.(Math.floor(count));
    else void nav.clearAppBadge?.();
  } catch {
    // ignore
  }
}

export function clearAppBadge(): void {
  if (typeof navigator === "undefined") return;
  try {
    void (navigator as BadgingNavigator).clearAppBadge?.();
  } catch {
    // ignore
  }
}

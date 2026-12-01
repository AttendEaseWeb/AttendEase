/**
 * Triggers a device vibration if supported. No-ops when reduced motion is
 * preferred, when haptics are disabled in localStorage ("attendease_haptics"
 * === "false"), or when the Vibration API is unavailable.
 * @param pattern e.g. 50 for a short 50ms vibration, or [50, 50, 50] for a sequence.
 */
function hapticsEnabled(): boolean {
  try {
    if (typeof localStorage !== "undefined" && localStorage.getItem("attendease_haptics") === "false") {
      return false;
    }
  } catch {
    // ignore storage errors
  }
  return true;
}

export const triggerHaptic = (pattern: number | number[] = 50) => {
  if (typeof window === "undefined" || !navigator || !navigator.vibrate) return;
  if (!hapticsEnabled()) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore vibration errors
  }
};

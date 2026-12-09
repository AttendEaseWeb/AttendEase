export type NavDockState =
  | "expanded"
  | "collapsed-left"
  | "collapsed-right"
  | "collapsed-center";

export type CollapsedDockState = Exclude<NavDockState, "expanded">;

export const NAV_DOCK_STORAGE_KEY = "attendease_nav_dock_state";
export const NAV_DOCK_LAST_COLLAPSE_STORAGE_KEY =
  "attendease_nav_dock_last_collapse";

export const SWIPE_DISTANCE_THRESHOLD_PX = 40;
export const SWIPE_VELOCITY_THRESHOLD_PX_MS = 0.45;
export const SWIPE_VELOCITY_MIN_DISTANCE_PX = 18;
export const DIAGONAL_AMBIGUITY_MAX_RATIO = Math.tan(Math.PI / 6); // tan(30deg) ≈ 0.5774
export const DRAG_CLICK_CANCEL_PX = 6;
export const BOTTOM_SYSTEM_ZONE_PX = 16;
export const COLLAPSED_CIRCLE_SIZE_PX = 54;
export const EXPANDED_BAR_HEIGHT_PX = 62;

const VALID_NAV_DOCK_STATES: ReadonlySet<string> = new Set<NavDockState>([
  "expanded",
  "collapsed-left",
  "collapsed-right",
  "collapsed-center",
]);

const VALID_COLLAPSED_STATES: ReadonlySet<string> = new Set<CollapsedDockState>([
  "collapsed-left",
  "collapsed-right",
  "collapsed-center",
]);

export function readNavDockState(): NavDockState {
  try {
    if (typeof window === "undefined") return "expanded";
    const raw = window.localStorage.getItem(NAV_DOCK_STORAGE_KEY);
    if (raw && VALID_NAV_DOCK_STATES.has(raw)) {
      return raw as NavDockState;
    }
  } catch {
    // Ignore storage read restrictions (e.g. private browsing / quota issues)
  }
  return "expanded";
}

export function writeNavDockState(state: NavDockState): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(NAV_DOCK_STORAGE_KEY, state);
  } catch {
    // Ignore storage write errors cleanly
  }
}

export function readLastCollapsedPosition(): CollapsedDockState {
  try {
    if (typeof window === "undefined") return "collapsed-center";
    const raw = window.localStorage.getItem(NAV_DOCK_LAST_COLLAPSE_STORAGE_KEY);
    if (raw && VALID_COLLAPSED_STATES.has(raw)) {
      return raw as CollapsedDockState;
    }
  } catch {
    // Ignore storage read errors cleanly
  }
  return "collapsed-center";
}

export function writeLastCollapsedPosition(pos: CollapsedDockState): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(NAV_DOCK_LAST_COLLAPSE_STORAGE_KEY, pos);
  } catch {
    // Ignore storage write errors cleanly
  }
}

export function isPointInBottomSystemZone(
  clientY: number,
  viewportHeight: number,
  bottomZonePx = BOTTOM_SYSTEM_ZONE_PX,
): boolean {
  if (viewportHeight <= 0) return false;
  return clientY >= viewportHeight - bottomZonePx;
}

export interface SwipeEvaluationInput {
  dx: number;
  dy: number;
  durationMs: number;
  startY?: number;
  viewportHeight?: number;
}

/**
 * Evaluates a completed pointer swipe on the expanded nav bar.
 * Returns the target collapsed dock position or `null` if the drag should snap back.
 *
 * Rules:
 * - Ignores gestures starting inside the bottom ~16px OS gesture zone.
 * - Ignores ambiguous diagonals within ±15° of 45° (ratio > tan(30°)).
 * - Commits on left/right/down when distance >= 40px OR velocity >= 0.45 px/ms (>= 18px min travel).
 * - Upward swipes snap back cleanly without collapsing.
 */
export function evaluateSwipeCollapse({
  dx,
  dy,
  durationMs,
  startY,
  viewportHeight,
}: SwipeEvaluationInput): CollapsedDockState | null {
  if (
    startY !== undefined &&
    viewportHeight !== undefined &&
    isPointInBottomSystemZone(startY, viewportHeight)
  ) {
    return null;
  }

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  const major = Math.max(absX, absY);
  const minor = Math.min(absX, absY);

  if (major === 0) return null;

  // Reject ambiguous diagonal strokes (inside 30°..60° cone between axes)
  if (minor / major > DIAGONAL_AMBIGUITY_MAX_RATIO) {
    return null;
  }

  const safeDurationMs = Math.max(1, durationMs);
  const velocity = major / safeDurationMs;
  const meetsDistance = major >= SWIPE_DISTANCE_THRESHOLD_PX;
  const meetsVelocity =
    major >= SWIPE_VELOCITY_MIN_DISTANCE_PX &&
    velocity >= SWIPE_VELOCITY_THRESHOLD_PX_MS;

  if (!meetsDistance && !meetsVelocity) {
    return null;
  }

  if (absX > absY) {
    return dx < 0 ? "collapsed-left" : "collapsed-right";
  }

  // Dominant vertical axis: only downward swipes collapse
  return dy > 0 ? "collapsed-center" : null;
}

/**
 * Computes damped rubber-band feedback offsets during an active drag gesture.
 */
export function dampDragOffset(
  dx: number,
  dy: number,
): { x: number; y: number } {
  const dampAxis = (val: number, maxOut: number) => {
    const sign = val < 0 ? -1 : 1;
    const mag = Math.abs(val);
    return sign * Math.min(maxOut, mag * 0.36);
  };

  return {
    x: dampAxis(dx, 44),
    y: dy >= 0 ? dampAxis(dy, 28) : dampAxis(dy, 8),
  };
}

// Single source of truth for *effective* connectivity.
//
// navigator.onLine only means "some network interface is up" — it stays true
// on captive portals, dead uplinks and when our own server is down. So we
// ping a lightweight health endpoint (short timeout, no cache) and treat
// only a good response as "online". Sync flushes must gate on this, never on
// navigator.onLine alone.

export type Reachability = "online" | "offline";

export interface ConnectivityState {
  reachability: Reachability;
  failures: number;
  lastCheckedAt?: string;
}

type Listener = (s: ConnectivityState) => void;

const HEALTH_URL = "/api/health";
const PING_TIMEOUT_MS = 4000;
const ONLINE_CACHE_MS = 10_000; // a fresh success is trusted briefly; failures are never cached
const BASE_INTERVAL_MS = 30_000;
const MAX_INTERVAL_MS = 120_000;

let state: ConnectivityState = {
  reachability:
    typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "online",
  failures: 0,
};
let listeners = new Set<Listener>();
let inFlight: Promise<boolean> | null = null;
let lastOkAt = 0;
let started = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let failurePingTimer: ReturnType<typeof setTimeout> | null = null;

export function getConnectivity(): ConnectivityState {
  return state;
}

export function subscribeConnectivity(fn: Listener): () => void {
  ensureStarted();
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

function emit(patch: Partial<ConnectivityState>) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn(state);
}

export async function pingNow(): Promise<boolean> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      emit({ reachability: "offline", failures: state.failures + 1, lastCheckedAt: new Date().toISOString() });
      return false;
    }
    try {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), PING_TIMEOUT_MS) : null;
      let res: Response;
      try {
        res = await fetch(HEALTH_URL, {
          method: "GET",
          cache: "no-store",
          ...(ctrl ? { signal: ctrl.signal } : {}),
        });
      } finally {
        if (timer) clearTimeout(timer);
      }
      if (res.ok) {
        lastOkAt = Date.now();
        emit({ reachability: "online", failures: 0, lastCheckedAt: new Date().toISOString() });
        return true;
      }
      emit({ reachability: "offline", failures: state.failures + 1, lastCheckedAt: new Date().toISOString() });
      return false;
    } catch {
      emit({ reachability: "offline", failures: state.failures + 1, lastCheckedAt: new Date().toISOString() });
      return false;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/** True only if the server actually answered recently. Cached successes only. */
export async function isEffectivelyOnline(): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  if (state.reachability === "online" && Date.now() - lastOkAt < ONLINE_CACHE_MS && lastOkAt > 0) {
    return true;
  }
  return pingNow();
}

/** Call after any failed request: re-check reachability (debounced). */
export function noteRequestFailure(): void {
  if (failurePingTimer) return;
  failurePingTimer = setTimeout(() => {
    failurePingTimer = null;
    void pingNow();
  }, 800);
}

function scheduleNext() {
  if (timer) clearTimeout(timer);
  const backoff = Math.min(BASE_INTERVAL_MS * 2 ** Math.min(state.failures, 2), MAX_INTERVAL_MS);
  timer = setTimeout(async () => {
    // Only poll while visible — background tabs don't need battery/data.
    if (typeof document === "undefined" || document.visibilityState === "visible") {
      await pingNow();
    }
    scheduleNext();
  }, backoff);
}

export function ensureStarted(): void {
  if (started || typeof window === "undefined" || typeof document === "undefined") return;
  started = true;
  window.addEventListener("online", () => void pingNow());
  window.addEventListener("offline", () => {
    emit({ reachability: "offline", failures: state.failures + 1, lastCheckedAt: new Date().toISOString() });
  });
  window.addEventListener("focus", () => void pingNow());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void pingNow();
  });
  void pingNow();
  scheduleNext();
}

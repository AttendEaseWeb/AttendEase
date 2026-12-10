// Client-side IndexedDB outbox, offline snapshot read fallback, unified queue sync, and service-worker registration.

import { addContentIndexEntry } from "./contentIndex";
import { isLocalFirstEnabled } from "../localfirst/flag";
import {
  enqueueLocalFirst,
  importLegacyOutboxOnce,
  localFirstRepository,
  pullLocalFirst,
  registerFallbackSyncHandler,
  syncLocalFirst,
  updateExternalSyncState,
  type SyncState,
} from "../localfirst/sync";
import {
  OFFLINE_DB_NAME,
  OFFLINE_DB_VERSION,
  SYNC_QUEUE_STORE,
  ensureOfflineStores,
  openOfflineDB,
} from "./offlineDb";
import {
  applyPendingMutationsToSnapshot,
  getOfflineCachedRead,
  getOfflineSyncMeta,
  getStoredAuthUser,
  isCacheableReadEndpoint,
  normalizeApiPath,
  saveOfflineSnapshot,
  setOfflineSyncMeta,
  splitApiPath,
  warmOfflineCache,
  type QueuedSyncItem,
} from "./offlineCache";

const API_CACHE_NAME = "attendease-api-cache-v1";
let swInitialized = false;
let activeFlushPromise: Promise<SyncState> | null = null;
let queueWriteChain: Promise<void> = Promise.resolve();

export { OFFLINE_DB_NAME, OFFLINE_DB_VERSION };

export function openSyncDB(): Promise<IDBDatabase> {
  return openOfflineDB();
}

export async function getPendingSyncItems(): Promise<QueuedSyncItem[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await openSyncDB();
  ensureOfflineStores(db);
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SYNC_QUEUE_STORE, "readonly");
    const store = transaction.objectStore(SYNC_QUEUE_STORE);
    const request = store.getAll();
    request.onsuccess = () => resolve((request.result as QueuedSyncItem[]) || []);
    request.onerror = () => reject(request.error);
  });
}

async function deleteSyncQueueItem(id: string): Promise<void> {
  const db = await openSyncDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SYNC_QUEUE_STORE, "readwrite");
    const store = transaction.objectStore(SYNC_QUEUE_STORE);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function putSyncQueueItem(item: QueuedSyncItem): Promise<void> {
  const db = await openSyncDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SYNC_QUEUE_STORE, "readwrite");
    const store = transaction.objectStore(SYNC_QUEUE_STORE);
    const request = store.put(item);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/**
 * Operations that can be durably queued offline and replayed sequentially when online.
 */
export function isSupportedOfflineOperation(pathname: string, method: string): boolean {
  const normalizedMethod = method.toUpperCase();
  if (normalizedMethod === "POST") {
    return (
      [
        "/api/attendance/manual",
        "/api/attendance/checkin",
        "/api/attendance/justification",
        "/api/attendance/justification/resolve",
        "/api/users",
        "/api/classes",
        "/api/sessions",
        "/api/excuses",
      ].includes(pathname) ||
      /^\/api\/classes\/[^/]+\/(enroll|unenroll)$/.test(pathname)
    );
  }

  if (normalizedMethod === "PUT") {
    return (
      /^\/api\/classes\/[^/]+$/.test(pathname) ||
      /^\/api\/classes\/[^/]+\/students$/.test(pathname) ||
      /^\/api\/excuses\/[^/]+\/status$/.test(pathname)
    );
  }

  if (normalizedMethod === "DELETE") {
    return (
      /^\/api\/classes\/[^/]+$/.test(pathname) ||
      /^\/api\/users\/[^/]+$/.test(pathname)
    );
  }

  return false;
}

function generateDeterministicOfflineId(pathname: string): string {
  const uuid = crypto.randomUUID();
  if (pathname === "/api/classes") return `cls-${uuid}`;
  if (pathname === "/api/sessions") return `sess-${uuid}`;
  return uuid;
}

function buildHeadersRecord(headers?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headers) return out;
  const h = new Headers(headers);
  h.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower !== "authorization" && lower !== "content-type") {
      out[key] = value;
    }
  });
  return out;
}

export function addToSyncQueue(
  url: string,
  method: string,
  payload: any,
  headers: HeadersInit = {},
): Promise<QueuedSyncItem> {
  const run = async (): Promise<QueuedSyncItem> => {
    const db = await openSyncDB();
    const items = await getPendingSyncItems();
    const latestSequence = items.reduce(
      (latest, item) => Math.max(latest, Number(item.sequence || 0)),
      0,
    );
    const sequence = Math.max(Date.now(), latestSequence + 1);
    const id = crypto.randomUUID();
    const normalizedMethod = method.toUpperCase();
    const pathname = splitApiPath(normalizeApiPath(url)).pathname;
    const currentUser = getStoredAuthUser();

    const body =
      normalizedMethod === "POST" && payload && typeof payload === "object"
        ? { ...payload, id: payload.id || generateDeterministicOfflineId(pathname) }
        : payload;

    const item: QueuedSyncItem = {
      id,
      sequence,
      url,
      method: normalizedMethod,
      headers: { ...buildHeadersRecord(headers), "Content-Type": "application/json" },
      payload: body,
      timestamp: sequence,
      userId: currentUser?.id,
      failed: false,
    };

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(SYNC_QUEUE_STORE, "readwrite");
      const store = transaction.objectStore(SYNC_QUEUE_STORE);
      const request = store.add(item);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });

    const updatedItems = await getPendingSyncItems();
    const scopedCount = scopedItemsForUser(updatedItems, currentUser?.id).length;
    updateExternalSyncState({
      phase: "saved-on-device",
      pendingCount: scopedCount,
      failed: updatedItems.filter((i) => i.failed).length,
    });

    return item;
  };

  const next = queueWriteChain.then(run, run);
  queueWriteChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function scopedItemsForUser(items: QueuedSyncItem[], userId?: string): QueuedSyncItem[] {
  return items
    .filter((item) => !item.userId || !userId || item.userId === userId)
    .sort((a, b) => (a.sequence ?? a.timestamp ?? 0) - (b.sequence ?? b.timestamp ?? 0));
}

/** Adopt a sliding-renewal token returned by the server (X-Refreshed-Token). */
export function adoptRefreshedToken(res: Response): void {
  try {
    const fresh = res.headers.get("X-Refreshed-Token");
    if (!fresh || typeof localStorage === "undefined") return;
    if (localStorage.getItem("attendease_token") === fresh) return;
    localStorage.setItem("attendease_token", fresh);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.controller?.postMessage({ type: "SET_AUTH_TOKEN", token: fresh });
    }
  } catch { /* storage unavailable: keep current token */ }
}

function withAuth(options: RequestInit): RequestInit {
  const headers = new Headers(options.headers);
  if (!headers.has("Authorization") && typeof localStorage !== "undefined") {
    const token = localStorage.getItem("attendease_token");
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  return { ...options, headers };
}

function applyIdRemapping(item: QueuedSyncItem, idMap: Map<string, string>): { url: string; payload: any } {
  let url = item.url;
  let payload = item.payload ? { ...item.payload } : item.payload;

  for (const [tempId, canonicalId] of idMap.entries()) {
    if (url.includes(tempId)) {
      url = url.replaceAll(tempId, canonicalId);
    }
    if (payload && typeof payload === "object") {
      if (payload.studentId === tempId) payload.studentId = canonicalId;
      if (payload.classId === tempId) payload.classId = canonicalId;
      if (payload.sessionId === tempId) payload.sessionId = canonicalId;
      if (Array.isArray(payload.enrolledStudentIds)) {
        payload.enrolledStudentIds = payload.enrolledStudentIds.map((id: string) =>
          id === tempId ? canonicalId : id,
        );
      }
      if (Array.isArray(payload.studentIds)) {
        payload.studentIds = payload.studentIds.map((id: string) =>
          id === tempId ? canonicalId : id,
        );
      }
    }
  }

  return { url, payload };
}

/**
 * Replays pending offline mutations for the current signed-in user directly
 * against their REST endpoints (preserving RBAC for all roles) and updates SyncStatus.
 */
export async function flushSyncQueue(includeFailed = false): Promise<SyncState> {
  if (isLocalFirstEnabled()) {
    return syncLocalFirst();
  }
  if (activeFlushPromise) return activeFlushPromise;

  activeFlushPromise = (async (): Promise<SyncState> => {
    const currentUser = getStoredAuthUser();
    const token =
      typeof localStorage !== "undefined" ? localStorage.getItem("attendease_token") : null;
    const metaKey = currentUser?.id ? `lastSyncedAt:${currentUser.id}` : "lastSyncedAt:anon";
    const storedLastSynced = await getOfflineSyncMeta<string>(metaKey).catch(() => undefined);

    const allItems = await getPendingSyncItems();
    const scoped = scopedItemsForUser(allItems, currentUser?.id);
    const items = includeFailed ? scoped : scoped.filter((item) => !item.failed);
    const preExistingFailed = scoped.filter((item) => item.failed).length;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return updateExternalSyncState({
        phase: "saved-on-device",
        pendingCount: scoped.length,
        failed: preExistingFailed,
        lastSyncedAt: storedLastSynced,
      });
    }

    if (!token) {
      return updateExternalSyncState({
        phase: scoped.length > 0 ? "saved-on-device" : "synced",
        pendingCount: scoped.length,
        failed: preExistingFailed,
        lastSyncedAt: storedLastSynced,
      });
    }

    if (items.length === 0) {
      return updateExternalSyncState({
        phase: preExistingFailed > 0 ? "failed" : "synced",
        pendingCount: scoped.length,
        failed: preExistingFailed,
        lastSyncedAt: storedLastSynced,
      });
    }

    updateExternalSyncState({
      phase: "syncing",
      pendingCount: scoped.length,
      failed: preExistingFailed,
      lastError: undefined,
    });

    const idMap = new Map<string, string>();
    let lastError: string | undefined;

    for (const item of items) {
      const { url: targetUrl, payload } = applyIdRemapping(item, idMap);
      const method = item.method.toUpperCase();
      try {
        const replayHeaders = new Headers(item.headers || {});
        replayHeaders.set("Content-Type", "application/json");
        const res = await fetch(
          targetUrl,
          withAuth({
            method,
            headers: replayHeaders,
            body:
              method !== "DELETE" && method !== "GET" && payload !== undefined
                ? JSON.stringify(payload)
                : undefined,
          }),
        );

        adoptRefreshedToken(res);
        // SW returned offline fallback while fetch did not reject
        if (res.status === 503 && res.headers.get("X-Offline-Fallback") === "true") {
          lastError = "Connection lost while syncing";
          await putSyncQueueItem({ ...item, failed: true, lastError });
          break;
        }

        if (
          res.ok ||
          (method === "DELETE" && res.status === 404) ||
          res.status === 409
        ) {
          if (res.ok && method === "POST" && payload?.id) {
            const responseData = await res.clone().json().catch(() => null);
            if (responseData?.id && responseData.id !== payload.id) {
              idMap.set(String(payload.id), String(responseData.id));
            }
          }
          await deleteSyncQueueItem(item.id);
        } else {
          const errBody = await res.clone().json().catch(() => null);
          lastError =
            (typeof errBody?.error === "string" && errBody.error) ||
            (typeof errBody?.error?.message === "string" && errBody.error.message) ||
            (typeof errBody?.message === "string" && errBody.message) ||
            `Request failed (${res.status})`;
          await putSyncQueueItem({ ...item, failed: true, lastError });
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Network error during sync";
        await putSyncQueueItem({ ...item, failed: true, lastError });
      }
    }

    const remaining = scopedItemsForUser(await getPendingSyncItems(), currentUser?.id);
    const failedCount = remaining.filter((item) => item.failed).length;

    if (failedCount > 0 || remaining.length > 0) {
      return updateExternalSyncState({
        phase: failedCount > 0 ? "failed" : "saved-on-device",
        pendingCount: remaining.length,
        failed: failedCount,
        lastSyncedAt: storedLastSynced,
        lastError,
      });
    }

    const syncedAt = new Date().toISOString();
    await setOfflineSyncMeta(metaKey, syncedAt).catch(() => {});
    const state = updateExternalSyncState({
      phase: "synced",
      pendingCount: 0,
      failed: 0,
      lastSyncedAt: syncedAt,
      lastError: undefined,
    });

    // Refresh snapshots and notify active screens so canonical server data replaces pending previews.
    await warmOfflineCache(currentUser, (ep) => offlineCapableFetch(ep)).catch(() => {});
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("attendease:synced"));
      window.dispatchEvent(new CustomEvent("attendance-updated"));
    }

    return state;
  })().finally(() => {
    activeFlushPromise = null;
  });

  return activeFlushPromise;
}

registerFallbackSyncHandler(flushSyncQueue);

export async function triggerCacheWarmForCurrentUser(): Promise<void> {
  const user = getStoredAuthUser();
  if (!user || (typeof navigator !== "undefined" && !navigator.onLine)) return;
  await warmOfflineCache(user, (ep) => offlineCapableFetch(ep));
}

export async function initializeOfflineSyncState(): Promise<void> {
  const currentUser = getStoredAuthUser();
  const items = await getPendingSyncItems().catch(() => []);
  const scoped = scopedItemsForUser(items, currentUser?.id);
  const failed = scoped.filter((i) => i.failed).length;
  const metaKey = currentUser?.id ? `lastSyncedAt:${currentUser.id}` : "lastSyncedAt:anon";
  const lastSyncedAt = await getOfflineSyncMeta<string>(metaKey).catch(() => undefined);

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    updateExternalSyncState({
      phase: "saved-on-device",
      pendingCount: scoped.length,
      failed,
      lastSyncedAt,
    });
    return;
  }

  if (scoped.length > 0) {
    await flushSyncQueue(false);
    return;
  }

  updateExternalSyncState({
    phase: failed > 0 ? "failed" : "synced",
    pendingCount: 0,
    failed,
    lastSyncedAt,
  });

  if (currentUser) {
    void triggerCacheWarmForCurrentUser();
  }
}

export async function registerServiceWorkerAndSync() {
  if ("serviceWorker" in navigator) {
    try {
      const registration = await navigator.serviceWorker.register("/sw.js");
      console.log("[App] Service Worker registered with scope:", registration.scope);

      const readyRegistration = await navigator.serviceWorker.ready;
      await addContentIndexEntry({
        id: "attendease-home",
        title: "AttendEase",
        description: "Offline attendance management",
        url: "/",
      });
      if (!isLocalFirstEnabled() && "sync" in readyRegistration) { // local-first uses app-side /api/sync/v2, not legacy SW /api/sync
        try {
          await (readyRegistration as any).sync.register("sync-data");
        } catch (error: any) {
          console.warn(
            "[App] Background Sync unavailable:",
            error?.message || error,
          );
        }
      }
    } catch (error) {
      console.error("[App] Service Worker registration failed:", error);
    }
  }

  if (!swInitialized && typeof window !== "undefined") {
    swInitialized = true;

    const sendSwControlMessages = () => {
      const controller = navigator.serviceWorker?.controller;
      controller?.postMessage({
        type: "SET_AUTH_TOKEN",
        token: localStorage.getItem("attendease_token"),
      });
      controller?.postMessage({ type: "SET_LOCAL_FIRST", value: isLocalFirstEnabled() });
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", sendSwControlMessages);
      navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data?.type === "SW_SYNC_REQUEST" && navigator.onLine) {
          if (isLocalFirstEnabled()) {
            void syncLocalFirst();
          } else {
            void flushSyncQueue(false);
          }
        }
      });
    }

    window.addEventListener("online", () => {
      sendSwControlMessages();
      if (isLocalFirstEnabled()) {
        void syncLocalFirst();
      } else {
        void flushSyncQueue(false);
      }
    });

    window.addEventListener("offline", () => {
      void getPendingSyncItems()
        .then((items) => {
          const scoped = scopedItemsForUser(items, getStoredAuthUser()?.id);
          updateExternalSyncState({
            phase: "saved-on-device",
            pendingCount: scoped.length,
            failed: scoped.filter((i) => i.failed).length,
          });
        })
        .catch(() => {});
    });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        if (isLocalFirstEnabled()) {
          void syncLocalFirst();
        } else {
          void flushSyncQueue(false);
        }
      }
    });

    sendSwControlMessages();
  }

  if (isLocalFirstEnabled()) {
    void importLegacyOutboxOnce(); // import old sync-queue once; clear after ack
  } else {
    void initializeOfflineSyncState();
  }
}

function localFirstEntity(pathname: string, payload: Record<string, unknown>): { type: "attendance" | "roster" | "class" | "session" | "excuse"; id: string; classId?: string; sessionId?: string; studentId?: string } {
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  if (pathname.startsWith("/api/attendance")) {
    const sessionId = str(payload.sessionId) ?? "unknown";
    const studentId = str(payload.studentId) ?? "unknown";
    return { type: "attendance", id: `${sessionId}:${studentId}`, sessionId, studentId, classId: str(payload.classId) };
  }
  if (pathname.startsWith("/api/excuses")) return { type: "excuse", id: str(payload.id) ?? pathname.split("/").pop() ?? "unknown", classId: str(payload.classId), studentId: str(payload.studentId) };
  if (pathname.startsWith("/api/sessions")) return { type: "session", id: str(payload.id) ?? pathname.split("/").pop() ?? "unknown", classId: str(payload.classId) };
  if (pathname.startsWith("/api/classes")) return { type: pathname.includes("enroll") || pathname.includes("unenroll") || pathname.includes("students") ? "roster" : "class", id: str(payload.id) ?? pathname.split("/").pop() ?? "unknown" };
  return { type: "class", id: str(payload.id) ?? "unknown" };
}

function offlineResponse(message: string, status = 503, extra: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({ error: message, offline: true, ...extra }), {
    status,
    headers: {
      "Content-Type": "application/json",
      "X-Offline-Fallback": "true",
    },
  });
}

function queuedMutationResponse(queuedItem: QueuedSyncItem, payload: any, message: string): Response {
  return new Response(
    JSON.stringify({
      success: true,
      queued: true,
      offline: true,
      message,
      id: queuedItem.payload?.id || queuedItem.id,
      createdAt: payload?.createdAt || new Date(queuedItem.timestamp || Date.now()).toISOString(),
      ...payload,
    }),
    {
      status: 202,
      headers: {
        "Content-Type": "application/json",
        "X-Offline-Queued": "true",
      },
    },
  );
}

function parseBodyPayload(body: BodyInit | null | undefined): any {
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  if (body && typeof body === "object") {
    return body;
  }
  return {};
}

export async function serveCachedOfflineRead(url: string): Promise<Response> {
  const normalized = normalizeApiPath(url);
  const { pathname } = splitApiPath(normalized);
  const currentUser = getStoredAuthUser();
  const allPending = await getPendingSyncItems().catch(() => []);
  const pending = scopedItemsForUser(allPending, currentUser?.id);

  if (currentUser?.id && isCacheableReadEndpoint(pathname)) {
    try {
      const cachedData = await getOfflineCachedRead(normalized, currentUser.id, pending);
      if (cachedData !== undefined) {
        return new Response(JSON.stringify(cachedData), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "X-Offline-Fallback": "true",
            "X-Offline-Cache": "hit",
          },
        });
      }
    } catch (cacheErr) {
      console.warn("IndexedDB offline read lookup failed:", cacheErr);
    }
  }

  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(API_CACHE_NAME);
      const origin =
        typeof window !== "undefined" && window.location?.origin
          ? window.location.origin
          : "http://localhost";
      const cachedResponse = await cache.match(new URL(url, origin).toString());
      if (cachedResponse) {
        const raw = await cachedResponse.clone().json().catch(() => undefined);
        if (raw !== undefined) {
          const withOverlay = applyPendingMutationsToSnapshot(normalized, raw, pending);
          return new Response(JSON.stringify(withOverlay ?? raw), {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "X-Offline-Fallback": "true",
              "X-Offline-Cache": "sw-hit",
            },
          });
        }
      }
    } catch (cacheError) {
      console.warn("Offline cache lookup failed:", cacheError);
    }
  }

  return offlineResponse("This data is unavailable while offline.");
}

export async function offlineCapableFetch(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const method = (options.method || "GET").toUpperCase();
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "http://localhost";
  const normalized = normalizeApiPath(url);
  const pathname = new URL(url, origin).pathname;
  const isMutation = ["POST", "PUT", "DELETE", "PATCH"].includes(method);

  // Local-first (VITE_LOCAL_FIRST=true): mutations go through the IndexedDB
  // repository + /api/sync/v2; old path below is untouched when off.
  if (isLocalFirstEnabled() && isMutation) {
    const payload = parseBodyPayload(options.body) as Record<string, unknown>;
    const entity = localFirstEntity(pathname, payload);
    const result = await enqueueLocalFirst({
      entity,
      kind: method === "DELETE" ? "delete" : "upsert",
      payload,
    });
    return new Response(JSON.stringify({ success: true, queued: true, phase: result.phase, ...payload }), {
      status: 202,
      headers: { "Content-Type": "application/json", "X-Local-First": "true" },
    });
  }

  // Local-first reads: pull incrementally + serve from local repository.
  if (isLocalFirstEnabled() && !isMutation) {
    await pullLocalFirst().catch(() => {});
    const type =
      pathname.startsWith("/api/attendance") ? "attendance" :
      pathname.startsWith("/api/classes") ? "class" :
      pathname.startsWith("/api/sessions") ? "session" :
      pathname.startsWith("/api/excuses") && !pathname.endsWith("/photo") ? "excuse" :
      pathname.startsWith("/api/users") ? "user" : undefined;
    if (type) {
      const data = await localFirstRepository.listEntities(type);
      return new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json", "X-Local-First": "true" } });
    }
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    if (isMutation) {
      if (!isSupportedOfflineOperation(pathname, method)) {
        return offlineResponse("This operation cannot be completed while offline.");
      }

      const payload = parseBodyPayload(options.body);
      const queuedItem = await addToSyncQueue(url, method, payload, options.headers);

      if ("serviceWorker" in navigator) {
        try {
          const registration = await navigator.serviceWorker.ready;
          if ("sync" in registration) {
            await (registration as any).sync.register("sync-data");
          }
        } catch (error: any) {
          console.warn("Background Sync registration skipped:", error?.message || error);
        }
      }

      return queuedMutationResponse(
        queuedItem,
        payload,
        "Saved locally. It will sync when the connection returns.",
      );
    }

    return serveCachedOfflineRead(url);
  }

  try {
    const res = await fetch(url, withAuth(options));
    adoptRefreshedToken(res);

    // If SW synthesized an offline 503 response while browser thought it was online:
    if (res.status === 503 && res.headers.get("X-Offline-Fallback") === "true") {
      if (isMutation) {
        if (!isSupportedOfflineOperation(pathname, method)) return res;
        const payload = parseBodyPayload(options.body);
        const queuedItem = await addToSyncQueue(url, method, payload, options.headers);
        return queuedMutationResponse(
          queuedItem,
          payload,
          "The server could not be reached. Saved locally for retry.",
        );
      }
      return serveCachedOfflineRead(url);
    }

    // Cache successful GET responses in user-scoped IndexedDB store.
    if (!isMutation && res.ok && isCacheableReadEndpoint(pathname)) {
      const currentUser = getStoredAuthUser();
      if (currentUser?.id) {
        const cloned = res.clone();
        const data = await cloned.json().catch(() => undefined);
        if (data !== undefined) {
          await saveOfflineSnapshot(currentUser.id, normalized, data).catch(() => {});

          const pending = scopedItemsForUser(
            await getPendingSyncItems().catch(() => []),
            currentUser.id,
          );
          if (pending.length > 0) {
            const overlaid = applyPendingMutationsToSnapshot(normalized, data, pending);
            if (overlaid !== undefined) {
              return new Response(JSON.stringify(overlaid), {
                status: res.status,
                headers: res.headers,
              });
            }
          }
        }
      }
    }

    return res;
  } catch (error) {
    if (options.signal?.aborted) {
      throw error;
    }

    if (isMutation) {
      if (!isSupportedOfflineOperation(pathname, method)) {
        return offlineResponse("The server could not be reached.");
      }

      const payload = parseBodyPayload(options.body);
      const queuedItem = await addToSyncQueue(url, method, payload, options.headers);

      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        try {
          const registration = await navigator.serviceWorker.ready;
          if ("sync" in registration) {
            await (registration as any).sync.register("sync-data");
          }
        } catch (syncError: any) {
          console.warn("Background Sync registration skipped:", syncError?.message || syncError);
        }
      }

      return queuedMutationResponse(
        queuedItem,
        payload,
        "The server could not be reached. Saved locally for retry.",
      );
    }

    return serveCachedOfflineRead(url);
  }
}

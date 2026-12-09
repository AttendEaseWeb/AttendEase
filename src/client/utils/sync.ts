// Client-side IndexedDB outbox and service-worker registration.

import { addContentIndexEntry } from "./contentIndex";
import { isLocalFirstEnabled } from "../localfirst/flag";
import { enqueueLocalFirst, importLegacyOutboxOnce, localFirstRepository, noteLegacyPending, pullLocalFirst, syncLocalFirst } from "../localfirst/sync";
import { isEffectivelyOnline } from "../connectivity";

const SYNC_DB_NAME = "AttendEaseOfflineDB";
const API_CACHE_NAME = "attendease-api-cache-v1";

export function openSyncDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SYNC_DB_NAME, 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains("sync-queue")) {
        db.createObjectStore("sync-queue", { keyPath: "id" });
      }
    };
  });
}

export async function getPendingSyncItems(): Promise<any[]> {
  const db = await openSyncDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("sync-queue", "readonly");
    const store = transaction.objectStore("sync-queue");
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Only operations explicitly supported by POST /api/sync are queued. Unsupported
 * mutations return an honest 503 instead of pretending that they were saved.
 */
function isSupportedOfflineOperation(pathname: string, method: string) {
  if (method === "POST") {
    return [
      "/api/attendance/manual",
      "/api/attendance/checkin",
      "/api/users",
      "/api/classes",
      "/api/sessions",
    ].includes(pathname);
  }

  if (method === "PUT") {
    return /^\/api\/classes\/[^/]+$/.test(pathname);
  }

  if (method === "DELETE") {
    return (
      /^\/api\/classes\/[^/]+$/.test(pathname) ||
      /^\/api\/users\/[^/]+$/.test(pathname)
    );
  }

  return false;
}

export async function addToSyncQueue(
  url: string,
  method: string,
  payload: any,
  headers: any = {},
) {
  const db = await openSyncDB();
  const items = await getPendingSyncItems();
  const latestSequence = items.reduce(
    (latest, item) => Math.max(latest, Number(item.sequence || 0)),
    0,
  );
  const sequence = Math.max(Date.now(), latestSequence + 1);
  const id = crypto.randomUUID();
  const normalizedMethod = method.toUpperCase();

  const body =
    normalizedMethod === "POST" && payload && typeof payload === "object"
      ? { ...payload, id: payload.id || id }
      : payload;

  const item = {
    id,
    sequence,
    url,
    method: normalizedMethod,
    headers: { ...headers, "Content-Type": "application/json" },
    payload: body,
    timestamp: sequence,
  };

  // Editing a queued attendance mark updates the queued intent in place
  // (same id/sequence) instead of appending a duplicate.
  const isAttendance = ["/api/attendance/manual", "/api/attendance/checkin"].includes(new URL(url, "http://localhost").pathname);
  const existing = isAttendance
    ? items.find((i) => i.method === normalizedMethod && i.url === url && i.payload?.sessionId && i.payload.sessionId === body?.sessionId && i.payload?.studentId === body?.studentId)
    : undefined;
  if (existing) {
    const updated = { ...existing, payload: body, headers: item.headers };
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("sync-queue", "readwrite");
      const request = transaction.objectStore("sync-queue").put(updated);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
    return updated;
  }

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("sync-queue", "readwrite");
    const store = transaction.objectStore("sync-queue");
    const request = store.add(item);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });

  return item;
}

function storageFullResponse(): Response {
  return offlineResponse("Device storage is full. Free up space, then try again — this change was NOT saved.", 507);
}

async function noteLegacyCount(): Promise<void> {
  try { noteLegacyPending((await getPendingSyncItems()).length); } catch { /* indicator only */ }
}

export async function discardLegacyQueueItem(id: string): Promise<number> {
  const db = await openSyncDB();
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction("sync-queue", "readwrite").objectStore("sync-queue").delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
  const remaining = (await getPendingSyncItems()).length;
  noteLegacyPending(remaining);
  return remaining;
}

export async function retryLegacyQueue(): Promise<void> {
  if ("serviceWorker" in navigator) {
    const registration = await navigator.serviceWorker.ready;
    if ("sync" in registration) {
      try { await (registration as any).sync.register("sync-data"); } catch { /* focus flush covers it */ }
    }
    navigator.serviceWorker.controller?.postMessage({ type: "TRIGGER_SYNC" });
  }
  await noteLegacyCount();
}

export async function retryLegacyQueueItem(id: string): Promise<void> {
  const db = await openSyncDB();
  const items = await getPendingSyncItems();
  const it = items.find((i) => i.id === id);
  if (it) {
    const { status: _s, lastError: _e, ...rest } = it;
    await new Promise<void>((resolve, reject) => {
      const request = db.transaction("sync-queue", "readwrite").objectStore("sync-queue").put(rest);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
  await retryLegacyQueue();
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

  window.addEventListener("online", () => {
    const controller = navigator.serviceWorker.controller;
    controller?.postMessage({ type: "SET_AUTH_TOKEN", token: localStorage.getItem("attendease_token") });
    controller?.postMessage({ type: "TRIGGER_SYNC" });
    if (isLocalFirstEnabled()) void syncLocalFirst(); // local-first reconnect merge
  });

  // Seed the service worker with the current token (not stored in SW caches).
  const controller = navigator.serviceWorker.controller;
  controller?.postMessage({
    type: "SET_AUTH_TOKEN",
    token: localStorage.getItem("attendease_token"),
  });
  controller?.postMessage({ type: "SET_LOCAL_FIRST", value: isLocalFirstEnabled() });
  if (isLocalFirstEnabled()) {
    void importLegacyOutboxOnce(); // import old sync-queue once; clear after ack
    void syncLocalFirst(); // flush on startup (iOS: no Background Sync)
  } else {
    void noteLegacyCount();
  }

  // Focus/visibility flush: iOS Safari has no Background Sync and may not
  // fire `online` when the app is merely foregrounded while already online.
  const flushOnFocus = async () => {
    if (!(await isEffectivelyOnline())) return; // dead connection: don't flush into the void
    const token = localStorage.getItem("attendease_token");
    navigator.serviceWorker.controller?.postMessage({ type: "SET_AUTH_TOKEN", token });
    if (isLocalFirstEnabled()) {
      void syncLocalFirst();
    } else {
      navigator.serviceWorker.controller?.postMessage({ type: "TRIGGER_SYNC" });
      void noteLegacyCount();
    }
  };
  window.addEventListener("focus", flushOnFocus);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") flushOnFocus();
  });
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

function withAuth(options: RequestInit): RequestInit {
  const headers = new Headers(options.headers);
  if (!headers.has("Authorization") && typeof localStorage !== "undefined") {
    const token = localStorage.getItem("attendease_token");
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  return { ...options, headers };
}

export async function offlineCapableFetch(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const method = (options.method || "GET").toUpperCase();
  const pathname = new URL(url, window.location.origin).pathname;
  const isMutation = ["POST", "PUT", "DELETE", "PATCH"].includes(method);

  // Local-first (VITE_LOCAL_FIRST=true): mutations go through the IndexedDB
  // repository + /api/sync/v2; old path below is untouched when off.
  if (isLocalFirstEnabled() && isMutation) {
    let payload: Record<string, unknown> = {};
    if (typeof options.body === "string") {
      try { payload = JSON.parse(options.body); } catch { payload = {}; }
    } else if (options.body && typeof options.body === "object") {
      payload = options.body as unknown as Record<string, unknown>;
    }
    const entity = localFirstEntity(pathname, payload);
    let result;
    try {
      result = await enqueueLocalFirst({
        entity,
        kind: method === "DELETE" ? "delete" : "upsert",
        payload,
      });
    } catch {
      return storageFullResponse();
    }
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

  if (!navigator.onLine && isMutation) {
    if (!isSupportedOfflineOperation(pathname, method)) {
      return offlineResponse(
        "This operation cannot be completed while offline.",
      );
    }

    let payload: any = {};
    if (typeof options.body === "string") {
      try {
        payload = JSON.parse(options.body);
      } catch {
        payload = {};
      }
    } else if (options.body && typeof options.body === "object") {
      payload = options.body;
    }

    let queuedItem;
    try {
      queuedItem = await addToSyncQueue(url, method, payload, options.headers);
    } catch {
      return storageFullResponse();
    }
    void noteLegacyCount();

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

    return new Response(
      JSON.stringify({
        success: true,
        queued: true,
        offline: true,
        message: "Saved locally. It will sync when the connection returns.",
        id: queuedItem.payload.id,
        createdAt: payload.createdAt,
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

  try {
    return await fetch(url, withAuth(options));
  } catch (error) {
    if (isMutation) {
      if (!isSupportedOfflineOperation(pathname, method)) {
        return offlineResponse("The server could not be reached.");
      }

      let payload: any = {};
      if (typeof options.body === "string") {
        try {
          payload = JSON.parse(options.body);
        } catch {
          payload = {};
        }
      } else if (options.body && typeof options.body === "object") {
        payload = options.body;
      }

      let queuedItem;
      try {
        queuedItem = await addToSyncQueue(url, method, payload, options.headers);
      } catch {
        return storageFullResponse();
      }
      void noteLegacyCount();

      if ("serviceWorker" in navigator) {
        try {
          const registration = await navigator.serviceWorker.ready;
          if ("sync" in registration) {
            await (registration as any).sync.register("sync-data");
          }
        } catch (syncError: any) {
          console.warn("Background Sync registration skipped:", syncError?.message || syncError);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          queued: true,
          offline: true,
          message: "The server could not be reached. Saved locally for retry.",
          id: queuedItem.payload.id,
          createdAt: payload.createdAt,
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

    if ("caches" in window) {
      try {
        const cache = await caches.open(API_CACHE_NAME);
        const cachedResponse = await cache.match(
          new URL(url, window.location.origin).toString(),
        );
        if (cachedResponse) {
          const response = new Response(cachedResponse.body, cachedResponse);
          response.headers.set("X-Offline-Fallback", "true");
          return response;
        }
      } catch (cacheError) {
        console.warn("Offline cache lookup failed:", cacheError);
      }
    }

    return offlineResponse("This data is unavailable while offline.");
  }
}

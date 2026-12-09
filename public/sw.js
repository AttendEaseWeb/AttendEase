let authToken = null;
let localFirst = false;

const CACHE_NAME = "attendease-cache-v12";
const API_CACHE_NAME = "attendease-api-cache-v1";
const CORE_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/favicon.ico",
  "/icon-192.png",
  "/icon-512.png",
  "/OneSignalSDKWorker.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(CORE_ASSETS);

      // Vite emits hashed JS/CSS names that are not known until build time.
      // Read the built document and precache its initial shell dependencies.
      try {
        const response = await fetch("/", { cache: "no-store" });
        if (response.ok) {
          const html = await response.text();
          const assetUrls = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
            .map((match) => match[1])
            .filter((url, index, urls) => urls.indexOf(url) === index);

          await Promise.all(
            assetUrls.map(async (url) => {
              try {
                const assetResponse = await fetch(url, { cache: "no-cache" });
                if (assetResponse.ok) await cache.put(url, assetResponse);
              } catch (error) {
                console.warn("[Service Worker] Failed to precache asset:", url, error);
              }
            }),
          );
        }
      } catch (error) {
        console.warn("[Service Worker] Could not inspect the app shell:", error);
      }

      // Precache every built chunk (incl. lazy tabs) from the build manifest,
      // best-effort per asset so one failure doesn't abort the install.
      try {
        const manifestResponse = await fetch("/precache-manifest.json", { cache: "no-store" });
        if (manifestResponse.ok) {
          const manifest = await manifestResponse.json();
          const assets = Array.isArray(manifest.assets) ? manifest.assets.filter((u) => typeof u === "string") : [];
          await Promise.all(
            assets.map(async (url) => {
              try {
                const assetResponse = await fetch(url, { cache: "no-cache" });
                if (assetResponse.ok) await cache.put(url, assetResponse);
              } catch (error) {
                console.warn("[Service Worker] Failed to precache manifest asset:", url, error);
              }
            }),
          );
        }
      } catch (error) {
        console.warn("[Service Worker] Could not read precache manifest:", error);
      }

      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(
            (name) =>
              name !== CACHE_NAME &&
              (name.startsWith("attendease-cache-") ||
                name.startsWith("attendease-api-cache")),
          )
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

function isCacheableApi(url) {
  if (localFirst) return false; // local-first: do not cache PII API responses
  // Avoid retaining PII-bearing API responses in Cache Storage.
  return /^\/api\/(classes|sessions)(?:\/|$)/.test(url.pathname);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (url.pathname.startsWith("/api/")) {
    if (request.method !== "GET") return;

    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok && isCacheableApi(url) && url.origin === self.location.origin) {
            const cache = await caches.open(API_CACHE_NAME);
            cache.put(request, response.clone());
          }
          return response;
        } catch (error) {
          if (isCacheableApi(url)) {
            const cachedResponse = await caches.match(request, { cacheName: API_CACHE_NAME });
            if (cachedResponse) return cachedResponse;
          }

          return new Response(
            JSON.stringify({ error: "This data is unavailable while offline." }),
            {
              status: 503,
              headers: {
                "Content-Type": "application/json",
                "X-Offline-Fallback": "true",
              },
            },
          );
        }
      })(),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok && url.origin === self.location.origin) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
          }
          return response;
        } catch (error) {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match(request)) ||
            (await cache.match("/index.html")) ||
            new Response("Offline", { status: 503 })
          );
        }
      })(),
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(request);
      if (cachedResponse) return cachedResponse;

      try {
        const response = await fetch(request);
        if (request.method === "GET" && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        return new Response("Offline", { status: 503 });
      }
    })(),
  );
});

function openSyncDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("AttendEaseOfflineDB", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("sync-queue")) {
        db.createObjectStore("sync-queue", { keyPath: "id" });
      }
    };
  });
}

function getAllQueueItems() {
  return openSyncDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction("sync-queue", "readonly");
        const store = transaction.objectStore("sync-queue");
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
      }),
  );
}

function deleteQueueItem(id) {
  return openSyncDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction("sync-queue", "readwrite");
        const store = transaction.objectStore("sync-queue");
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      }),
  );
}

const PERMANENT_ERROR = /Forbidden|SESSION_CLOSED|NOT_ENROLLED|NO_SESSION|NO_CLASS|NO_STUDENT|BAD_STATUS|not enrolled|Session not found|Class section not found|Student is not enrolled|Invalid attendance status/i;

function putQueueItem(item) {
  return openSyncDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction("sync-queue", "readwrite");
        const request = transaction.objectStore("sync-queue").put(item);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      }),
  );
}

async function processSyncQueue() {
  if (localFirst) return; // local-first uses app-side /api/sync/v2
  const items = (await getAllQueueItems())
    .filter((i) => i.status !== "failed-permanent") // permanent failures wait for manual Retry/Discard in the app
    .sort((a, b) => (a.sequence ?? a.timestamp ?? 0) - (b.sequence ?? b.timestamp ?? 0));
  if (items.length === 0) return;

  const response = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
    body: JSON.stringify({ operations: items }),
  });

  const payload = await response.json().catch(() => null);
  if (!payload || !Array.isArray(payload.results)) {
    throw new Error(`Sync endpoint returned an invalid response (${response.status})`);
  }

  const resultById = new Map(payload.results.map((result) => [result.id, result]));
  await Promise.all(
    items.map(async (item) => {
      const result = resultById.get(item.id);
      // Preserve errored operations for retry. Unsupported operations are safe to
      // discard only after the server has explicitly classified them.
      if (result && (result.status === "success" || result.status === "skipped" || result.status === "unsupported")) {
        await deleteQueueItem(item.id);
      } else if (result && result.status === "error") {
        const msg = result.error || result.reason || "sync failed";
        await putQueueItem({ ...item, status: PERMANENT_ERROR.test(msg) ? "failed-permanent" : "failed", lastError: msg });
      }
    }),
  );

  if (payload.results.some((result) => result.status === "error")) {
    throw new Error("One or more offline operations failed to sync");
  }
}

self.addEventListener("sync", (event) => {
  if (event.tag === "sync-data") {
    event.waitUntil(processSyncQueue());
  }
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SET_LOCAL_FIRST") {
    localFirst = event.data.value === true;
    return;
  }
  if (event.data?.type === "SET_AUTH_TOKEN") {
    authToken = event.data.token || null;
    return;
  }
  if (event.data?.type === "TRIGGER_SYNC") {
    event.waitUntil(processSyncQueue());
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { indexedDB, IDBKeyRange } from "fake-indexeddb";
import vm from "node:vm";

// Drive the real public/sw.js handlers in a vm sandbox (no browser).
// Seeded legacy queue: AttendEaseOfflineDB/sync-queue.

const idb = indexedDB as unknown as IDBFactory;
(globalThis as { indexedDB?: IDBFactory }).indexedDB = idb;
(globalThis as { IDBKeyRange?: typeof IDBKeyRange }).IDBKeyRange = IDBKeyRange;

function openLegacy(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = idb.open("AttendEaseOfflineDB", 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("sync-queue")) req.result.createObjectStore("sync-queue", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function seedQueue(items: unknown[]) {
  const db = await openLegacy();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("sync-queue", "readwrite");
    const store = tx.objectStore("sync-queue");
    store.clear();
    for (const it of items) store.put(it);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function queueIds(): Promise<string[]> {
  const db = await openLegacy();
  const rows = await new Promise<Array<{ id: string }>>((resolve, reject) => {
    const r = db.transaction("sync-queue", "readonly").objectStore("sync-queue").getAll();
    r.onsuccess = () => resolve(r.result as Array<{ id: string }>);
    r.onerror = () => reject(r.error);
  });
  db.close();
  return rows.map((r) => r.id).sort();
}

function loadSw(fetchImpl: (url: string, init?: any) => Promise<any>, cacheKeys: string[] = []) {
  const handlers: Record<string, (ev: any) => void> = {};
  const deleted: string[] = [];
  const putUrls: string[] = [];
  const sandbox: Record<string, unknown> = {
    console,
    URL, Response, Request, Headers, Promise, JSON, Map, Set, Error, Date, Math,
    indexedDB: idb,
    fetch: fetchImpl,
    caches: {
      open: async () => ({
        addAll: async () => {},
        put: async (url: string) => { putUrls.push(String(url)); },
        match: async () => undefined,
      }),
      keys: async () => cacheKeys,
      delete: async (name: string) => { deleted.push(name); return true; },
      match: async () => undefined,
    },
  };
  const selfObj: Record<string, unknown> = {
    addEventListener: (type: string, fn: (ev: any) => void) => { handlers[type] = fn; },
    location: { origin: "http://localhost" },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  sandbox.self = selfObj;
  // sw.js toggles plain module-level `let`s; expose self as global too
  (sandbox as any).self = selfObj;
  const ctx = vm.createContext(sandbox);
  (ctx as any).self = selfObj;
  const src = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
  vm.runInContext(src, ctx, { filename: "sw.js" });
  return { handlers, deleted, putUrls, ctx };
}

function syncEvent(tag = "sync-data") {
  let promise: Promise<unknown> = Promise.resolve();
  const ev = { tag, waitUntil: (p: Promise<unknown>) => { promise = Promise.resolve(p); } };
  return { ev, done: () => promise };
}

const item = (id: string, sequence: number) => ({ id, sequence, timestamp: sequence, url: "/api/attendance/manual", method: "POST", payload: { id, sessionId: "se1", studentId: "s1", status: "PRESENT" } });

test("SW legacy queue: flushes in sequence order; partial failure keeps only failed item", async () => {
  const bodies: any[] = [];
  const { handlers } = loadSw(async (_url, init) => {
    const body = JSON.parse(init.body);
    bodies.push(body);
    return new Response(JSON.stringify({ results: [
      { id: "op-b", status: "error", error: "boom" },
      { id: "op-a", status: "success" },
    ] }), { status: 207, headers: { "Content-Type": "application/json" } });
  });
  await seedQueue([item("op-b", 2), item("op-a", 1)]);

  handlers.message({ data: { type: "SET_AUTH_TOKEN", token: "t" } });
  const { ev, done } = syncEvent();
  handlers.sync(ev);
  await assert.rejects(done(), /failed to sync/);

  assert.deepEqual(bodies[0].operations.map((o: any) => o.id), ["op-a", "op-b"], "sequence order");
  assert.deepEqual(await queueIds(), ["op-b"], "success deleted, error retained");
});

test("SW legacy queue: 401/invalid response retains every item", async () => {
  const { handlers } = loadSw(async () => new Response(JSON.stringify({ message: "Unauthenticated" }), { status: 401 }));
  await seedQueue([item("op-1", 1), item("op-2", 2)]);
  const { ev, done } = syncEvent();
  handlers.sync(ev);
  await assert.rejects(done());
  assert.deepEqual(await queueIds(), ["op-1", "op-2"]);
});

test("SW activate deletes old shell AND api caches", async () => {
  const { handlers, deleted } = loadSw(async () => new Response("{}", { status: 200 }), [
    "attendease-cache-v11", "attendease-api-cache-v1", "attendease-cache-v12", "unrelated-cache",
  ]);
  let p: Promise<unknown> = Promise.resolve();
  handlers.activate({ waitUntil: (x: Promise<unknown>) => { p = x; } });
  await p;
  assert.ok(deleted.includes("attendease-cache-v11"), "old shell cache deleted");
  assert.ok(deleted.includes("attendease-api-cache-v1"), "stale api cache deleted");
  assert.ok(!deleted.includes("attendease-cache-v12"), "current cache kept");
});

test("SW legacy queue: permanent error marked failed-permanent and excluded from auto-replay", async () => {
  let calls = 0;
  const { handlers } = loadSw(async () => {
    calls++;
    return new Response(JSON.stringify({ results: [{ id: "op-p", status: "error", error: "Forbidden: not allowed for this operation" }] }), { status: 207, headers: { "Content-Type": "application/json" } });
  });
  await seedQueue([item("op-p", 1)]);
  const first = syncEvent();
  handlers.sync(first.ev);
  await assert.rejects(first.done(), /failed to sync/);
  const db = await openLegacy();
  const rows = await new Promise<any[]>((resolve, reject) => {
    const r = db.transaction("sync-queue", "readonly").objectStore("sync-queue").getAll();
    r.onsuccess = () => resolve(r.result as any[]);
    r.onerror = () => reject(r.error);
  });
  db.close();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "failed-permanent");
  assert.match(rows[0].lastError, /Forbidden/);

  const second = syncEvent();
  handlers.sync(second.ev);
  await second.done();
  assert.equal(calls, 1, "permanent item not auto-replayed");
});

test("SW install precaches manifest assets incl. lazy chunks (best-effort)", async () => {
  const { handlers, putUrls } = loadSw(async (url: string) => {
    if (url.endsWith("/precache-manifest.json")) {
      return new Response(JSON.stringify({ assets: ["/assets/index-abc.js", "/assets/DashboardPage-def.js"] }), { status: 200 });
    }
    if (url === "/" || url.endsWith("/")) {
      return new Response('<script src="/assets/index-abc.js"></script>', { status: 200 });
    }
    return new Response("js", { status: 200 });
  });
  await seedQueue([]);
  let p: Promise<unknown> = Promise.resolve();
  handlers.install({ waitUntil: (x: Promise<unknown>) => { p = x; } });
  await p;
  assert.ok(putUrls.some((u) => u.includes("DashboardPage-def.js")), "lazy chunk precached: " + putUrls.join(","));
  assert.ok(putUrls.some((u) => u.includes("index-abc.js")), "shell asset precached");
});

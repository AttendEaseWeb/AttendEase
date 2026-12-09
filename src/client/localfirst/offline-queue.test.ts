import test from "node:test";
import assert from "node:assert/strict";
import { indexedDB, IDBKeyRange } from "fake-indexeddb";

// --- browser-global stubs (must precede module import) ---
(globalThis as { indexedDB?: IDBFactory }).indexedDB = indexedDB as IDBFactory;
(globalThis as { IDBKeyRange?: typeof IDBKeyRange }).IDBKeyRange = IDBKeyRange;
const nav = { onLine: false };
Object.defineProperty(globalThis, "navigator", { value: nav, configurable: true });
Object.defineProperty(globalThis, "window", { value: { location: { origin: "http://localhost" } }, configurable: true });
Object.defineProperty(globalThis, "localStorage", {
  value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  configurable: true,
});

type FetchCall = { body: any; status: number };
let fetchImpl: (call: FetchCall) => { status: number; body: unknown };
const fetchCalls: FetchCall[] = [];
(globalThis as { fetch: typeof fetch }).fetch = (async (_url: unknown, init?: { body?: string }) => {
  if (String(_url).includes("/api/health")) {
    return { ok: true, status: 200, json: async () => ({ ok: true }) } as Response;
  }
  const call: FetchCall = { body: init?.body ? JSON.parse(init.body) : null, status: 0 };
  fetchCalls.push(call);
  const r = fetchImpl(call);
  call.status = r.status;
  return {
    ok: r.status >= 200 && r.status < 300,
    status: r.status,
    json: async () => r.body,
  } as Response;
}) as typeof fetch;

const { localFirstRepository, enqueueLocalFirst, syncLocalFirst, retryFailed, wipeLocalFirstOnLogout, getSyncState } =
  await import("./sync");
const { LocalFirstRepository } = await import("./repository");
const { offlineCapableFetch } = await import("../utils/sync");

const att = (sessionId: string, studentId: string, status: string) => ({
  entity: { type: "attendance" as const, id: `${sessionId}:${studentId}`, sessionId, studentId },
  kind: "upsert" as const,
  payload: { status },
});

async function reset() {
  nav.onLine = false;
  fetchCalls.length = 0;
  (localFirstRepository as unknown as { db: IDBDatabase | null }).db?.close();
  (localFirstRepository as unknown as { db: unknown }).db = null;
  await localFirstRepository.open();
  await localFirstRepository.wipe();
}

test("1. offline mark queues with client id + pending status, no fetch attempted", async () => {
  await reset();
  fetchImpl = () => { throw new Error("must not fetch while offline"); };
  await enqueueLocalFirst(att("se1", "s1", "PRESENT"));
  const ops = await localFirstRepository.listOutbox();
  assert.equal(ops.length, 1);
  assert.match(ops[0].opId, /^[0-9a-f-]{36}$/);
  assert.equal(ops[0].status, "saved-on-device");
  assert.equal(fetchCalls.length, 0);
});

test("2. editing a queued item updates the queued intent, no duplicate", async () => {
  await reset();
  fetchImpl = () => { throw new Error("offline"); };
  await enqueueLocalFirst(att("se1", "s1", "PRESENT"));
  await enqueueLocalFirst(att("se1", "s1", "LATE")); // edit same record offline
  const ops = await localFirstRepository.listOutbox();
  assert.equal(ops.length, 1, "still one queued intent");
  assert.equal(ops[0].payload.status, "LATE");
});

test("3. queue persists across a simulated app restart (new repository instance)", async () => {
  await reset();
  fetchImpl = () => { throw new Error("offline"); };
  await enqueueLocalFirst(att("se1", "s2", "ABSENT"));
  const fresh = new LocalFirstRepository();
  const ops = await fresh.listOutbox();
  assert.equal(ops.length, 1);
  assert.equal(ops[0].payload.status, "ABSENT");
  (fresh as unknown as { db: IDBDatabase | null }).db?.close(); // don't block later upgrade test
});

test("4. reconnect flushes in original (enqueue) order, pending clears on ack", async () => {
  await reset();
  nav.onLine = false;
  fetchImpl = () => { throw new Error("offline"); };
  // opIds chosen so IndexedDB key order (aaaa,mmmm,zzzz) differs from enqueue order
  await enqueueLocalFirst({ ...att("se1", "s1", "PRESENT"), opId: "zzzz-1" });
  await enqueueLocalFirst({ ...att("se1", "s2", "PRESENT"), opId: "aaaa-2" });
  await enqueueLocalFirst({ ...att("se1", "s3", "PRESENT"), opId: "mmmm-3" });

  nav.onLine = true;
  fetchImpl = (call) => ({
    status: 200,
    body: { results: call.body.ops.map((o: any) => ({ opId: o.opId, status: "applied" })) },
  });
  await syncLocalFirst();
  assert.equal(fetchCalls.length, 1);
  assert.deepEqual(fetchCalls[0].body.ops.map((o: any) => o.opId), ["zzzz-1", "aaaa-2", "mmmm-3"], "original order");
  assert.equal((await localFirstRepository.listOutbox()).length, 0, "acked ops removed");
});

test("5. dropped response then replay: server 'duplicate' acks without duplication", async () => {
  await reset();
  nav.onLine = false;
  fetchImpl = () => { throw new Error("offline"); };
  await enqueueLocalFirst(att("se1", "s1", "PRESENT"));
  // simulate first flush where response is lost (fetch throws after server applied)
  nav.onLine = true;
  fetchImpl = () => { throw new Error("response dropped"); };
  await syncLocalFirst();
  assert.equal((await localFirstRepository.listOutbox()).length, 1, "retained after dropped response");
  // replay: server reports duplicate (idempotent by opId)
  fetchImpl = (call) => ({
    status: 200,
    body: { results: call.body.ops.map((o: any) => ({ opId: o.opId, status: "duplicate" })) },
  });
  await retryFailed();
  assert.equal((await localFirstRepository.listOutbox()).length, 0, "duplicate ack clears exactly once");
});

test("6. partial failure: applied clears, rejected stays failed+retryable, nothing dropped", async () => {
  await reset();
  nav.onLine = false;
  fetchImpl = () => { throw new Error("offline"); };
  await enqueueLocalFirst(att("se1", "s1", "PRESENT"));
  await enqueueLocalFirst(att("se1", "s2", "PRESENT"));
  const [a, b] = (await localFirstRepository.listOutbox()).map((o) => o.opId).sort((x, y) => x.localeCompare(y));
  // map by entity instead of sorted ids for determinism
  const ops = await localFirstRepository.listOutbox();
  const okId = ops.find((o) => o.entity.id.endsWith(":s1"))!.opId;
  const badId = ops.find((o) => o.entity.id.endsWith(":s2"))!.opId;
  void a; void b;

  nav.onLine = true;
  fetchImpl = () => ({
    status: 207,
    body: { results: [
      { opId: okId, status: "applied" },
      { opId: badId, status: "rejected", reason: "SESSION_CLOSED" },
    ] },
  });
  const state = await syncLocalFirst();
  const remaining = await localFirstRepository.listOutbox();
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].opId, badId);
  assert.equal(remaining[0].status, "failed");
  assert.match(remaining[0].lastError ?? "", /SESSION_CLOSED/);
  assert.equal(state.phase, "failed");

  // SESSION_CLOSED is permanent: global retry must not resurrect it...
  fetchImpl = () => ({ status: 200, body: { results: [{ opId: badId, status: "applied" }] } });
  await retryFailed();
  assert.equal((await localFirstRepository.listOutbox()).length, 1, "permanent op excluded from global retry");
  // ...but an explicit per-item retry forces one attempt.
  const { retryOp } = await import("./sync");
  await retryOp(badId);
  assert.equal((await localFirstRepository.listOutbox()).length, 0, "explicit retry eventually syncs");
});

test("7. auth expiry (401) pauses queue: items retained un-failed, resumes after re-login", async () => {
  await reset();
  nav.onLine = false;
  fetchImpl = () => { throw new Error("offline"); };
  await enqueueLocalFirst(att("se1", "s1", "PRESENT"));
  const before = getSyncState().lastSyncedAt;

  nav.onLine = true;
  fetchImpl = () => ({ status: 401, body: { message: "Unauthenticated" } });
  await syncLocalFirst();
  const ops = await localFirstRepository.listOutbox();
  assert.equal(ops.length, 1, "items kept on 401");
  assert.equal(ops[0].status, "saved-on-device", "paused pending, not failed");
  assert.equal(getSyncState().lastSyncedAt, before, "lastSyncedAt not stamped on 401");

  // re-login: next sync resumes and clears
  fetchImpl = (call) => ({
    status: 200,
    body: { results: call.body.ops.map((o: any) => ({ opId: o.opId, status: "applied" })) },
  });
  await syncLocalFirst();
  assert.equal((await localFirstRepository.listOutbox()).length, 0, "resumed after re-login");
});

test("8. logout with pending items refuses to wipe (no silent data loss)", async () => {
  await reset();
  nav.onLine = false;
  fetchImpl = () => { throw new Error("offline"); };
  await enqueueLocalFirst(att("se1", "s1", "PRESENT"));
  const pending = await wipeLocalFirstOnLogout();
  assert.ok(Number(pending) > 0, "wipe reports pending count instead of deleting");
  assert.equal((await localFirstRepository.listOutbox()).length, 1, "queued items retained");
  // cleanup for later tests in this file/process
  (localFirstRepository as unknown as { db: IDBDatabase | null }).db?.close();
  (localFirstRepository as unknown as { db: unknown }).db = null;
  await localFirstRepository.open();
  await localFirstRepository.wipe();
});

test("10. storage failure (QuotaExceededError) surfaces as 503 response, not a throw/loss", async () => {
  await reset();
  nav.onLine = false;
  const realIDB = globalThis.indexedDB;
  const quotaError = { name: "QuotaExceededError", message: "storage full" };
  const failingReq = (result?: unknown, error?: unknown) => {
    const r: Record<string, unknown> = { result, error };
    queueMicrotask(() => {
      if (error) (r.onerror as (() => void) | undefined)?.();
      else (r.onsuccess as (() => void) | undefined)?.();
    });
    return r;
  };
  const store = {
    getAll: () => failingReq([]),
    add: () => failingReq(undefined, quotaError),
    put: () => failingReq(undefined, quotaError),
    delete: () => failingReq(undefined),
  };
  const db = { objectStoreNames: { contains: () => true }, transaction: () => ({ objectStore: () => store }) };
  (globalThis as { indexedDB?: unknown }).indexedDB = { open: () => failingReq(db) };
  try {
    const res = await offlineCapableFetch("/api/attendance/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: "se1", studentId: "s1", status: "PRESENT" }),
    });
    assert.equal(res.status, 507);
    assert.match(JSON.stringify(await res.json()), /storage/i);
  } finally {
    (globalThis as { indexedDB?: IDBFactory }).indexedDB = realIDB;
  }
});

test("11. DB upgrade (v1->v2 create-if-missing) preserves queued items", async () => {
  await reset();
  fetchImpl = () => { throw new Error("offline"); };
  await enqueueLocalFirst(att("se1", "s9", "LATE"));
  const idb = globalThis.indexedDB as IDBFactory;
  (localFirstRepository as unknown as { db: IDBDatabase | null }).db?.close();
  (localFirstRepository as unknown as { db: IDBDatabase | null }).db = null;

  // simulate a future version bump whose upgrade only adds a new store
  const upgraded = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = idb.open("attendease-localfirst", 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("extra")) db.createObjectStore("extra", { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const items = await new Promise<unknown[]>((resolve, reject) => {
    if (!upgraded.objectStoreNames.contains("outbox")) return resolve([]);
    const r = upgraded.transaction("outbox", "readonly").objectStore("outbox").getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  assert.equal(items.length, 1, "queued op survived upgrade");
  upgraded.close();
});

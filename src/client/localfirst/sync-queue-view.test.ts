import test from "node:test";
import assert from "node:assert/strict";
import { indexedDB, IDBKeyRange } from "fake-indexeddb";

(globalThis as { indexedDB?: IDBFactory }).indexedDB = indexedDB as IDBFactory;
(globalThis as { IDBKeyRange?: typeof IDBKeyRange }).IDBKeyRange = IDBKeyRange;
Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
Object.defineProperty(globalThis, "localStorage", {
  value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  configurable: true,
});

let syncBodies: any[] = [];
let responder: (ops: any[]) => { status: number; body: unknown } = (ops) => ({
  status: 200,
  body: { results: ops.map((o) => ({ opId: o.opId, status: "applied" })) },
});
(globalThis as { fetch: typeof fetch }).fetch = (async (url: unknown, init?: { body?: string }) => {
  const u = String(url);
  if (u.includes("/api/health")) return { ok: true, status: 200, json: async () => ({}) } as Response;
  if (u.includes("/api/sync/v2")) {
    const body = JSON.parse(init?.body || "{}");
    syncBodies.push(body);
    const r = responder(body.ops ?? []);
    return { ok: r.status < 300, status: r.status, json: async () => r.body } as Response;
  }
  return { ok: true, status: 200, json: async () => ({}) } as Response;
}) as typeof fetch;

const { classifyFailure, discardOp, enqueueLocalFirst, listPendingOperations, localFirstRepository, retryOp, syncLocalFirst } =
  await import("./sync");

const att = (s: string) => ({
  entity: { type: "attendance" as const, id: `se1:${s}`, sessionId: "se1", studentId: s },
  kind: "upsert" as const,
  payload: { status: "PRESENT" },
});

async function reset() {
  syncBodies = [];
  await localFirstRepository.open();
  await localFirstRepository.wipe();
  // clear legacy queue too
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("AttendEaseOfflineDB", 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("sync-queue")) r.result.createObjectStore("sync-queue", { keyPath: "id" }); };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  await new Promise<void>((resolve) => {
    const tx = db.transaction("sync-queue", "readwrite");
    tx.objectStore("sync-queue").clear();
    tx.oncomplete = () => resolve();
  });
  db.close();
}

test("classifyFailure: 401/5xx/network retryable; 400/403/409 + server reasons permanent", () => {
  assert.equal(classifyFailure(undefined, 401), "retryable");
  assert.equal(classifyFailure(undefined, 503), "retryable");
  assert.equal(classifyFailure("sync failed (500)"), "retryable");
  assert.equal(classifyFailure("fetch failed"), "retryable");
  assert.equal(classifyFailure(undefined, 400), "permanent");
  assert.equal(classifyFailure(undefined, 403), "permanent");
  assert.equal(classifyFailure(undefined, 409), "permanent");
  assert.equal(classifyFailure("SESSION_CLOSED"), "permanent");
  assert.equal(classifyFailure("NOT_ENROLLED"), "permanent");
  assert.equal(classifyFailure("Forbidden: not allowed for this operation"), "permanent");
  assert.equal(classifyFailure("forged"), "permanent");
});

test("permanent failure stops auto-retry; explicit retryOp forces one attempt; discard removes", async () => {
  await reset();
  responder = (ops) => ({ status: 207, body: { results: ops.map((o) => ({ opId: o.opId, status: "rejected", reason: "SESSION_CLOSED" })) } });
  await enqueueLocalFirst(att("s1")); // auto-sync attempt #1 -> rejected permanent
  assert.equal(syncBodies.length, 1);
  let ops = await localFirstRepository.listOutbox();
  assert.equal(ops.length, 1);
  assert.equal(ops[0].status, "failed");

  syncBodies = [];
  await syncLocalFirst(); // auto-retry must skip permanent
  assert.equal(syncBodies.length, 0, "permanent op not auto-retried");

  const view = await listPendingOperations();
  assert.equal(view.length, 1);
  assert.equal(view[0].retryable, false);
  assert.match(view[0].errorText ?? "", /SESSION_CLOSED/);
  assert.match(view[0].title, /Attendance/);

  // explicit retry with server now accepting
  responder = (ops2) => ({ status: 200, body: { results: ops2.map((o) => ({ opId: o.opId, status: "applied" })) } });
  await retryOp(ops[0].opId);
  assert.equal((await localFirstRepository.listOutbox()).length, 0, "explicit retry flushed");

  // discard path
  await reset();
  responder = () => ({ status: 207, body: { results: [] } });
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  await enqueueLocalFirst(att("s2"));
  const [queued] = await localFirstRepository.listOutbox();
  await discardOp(queued.opId);
  assert.equal((await localFirstRepository.listOutbox()).length, 0, "discarded");
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
});

test("listPendingOperations merges local outbox + legacy queue", async () => {
  await reset();
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  await enqueueLocalFirst(att("s3"));
  // seed a legacy item directly
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("AttendEaseOfflineDB", 1);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  await new Promise<void>((resolve) => {
    const tx = db.transaction("sync-queue", "readwrite");
    tx.objectStore("sync-queue").put({
      id: "legacy-1", sequence: 1, timestamp: Date.now(), url: "/api/attendance/manual", method: "POST",
      payload: { id: "legacy-1", sessionId: "se1", studentId: "s9", status: "LATE" },
    });
    tx.oncomplete = () => resolve();
  });
  db.close();
  const view = await listPendingOperations();
  assert.equal(view.filter((v) => v.source === "local").length, 1);
  assert.equal(view.filter((v) => v.source === "legacy").length, 1);
  assert.equal(view.find((v) => v.source === "legacy")!.statusLabel, "pending");
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
});

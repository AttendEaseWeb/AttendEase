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

let healthResponder: () => Promise<{ ok: boolean; status: number }> = async () => ({ ok: true, status: 200 });
let syncV2Calls = 0;
(globalThis as { fetch: typeof fetch }).fetch = (async (url: unknown) => {
  const u = String(url);
  if (u.includes("/api/health")) return healthResponder() as Promise<Response>;
  if (u.includes("/api/sync/v2")) {
    syncV2Calls++;
    return { ok: true, status: 200, json: async () => ({ results: [] }) } as Response;
  }
  if (u.includes("/api/sync/v2/pull")) return { ok: true, status: 200, json: async () => ({ changes: [], cursor: "x" }) } as Response;
  return { ok: true, status: 200, json: async () => ({}) } as Response;
}) as typeof fetch;

const { getConnectivity, pingNow, isEffectivelyOnline } = await import("./connectivity");
const { enqueueLocalFirst, localFirstRepository } = await import("./localfirst/sync");

test("health success -> online; concurrent pings dedupe to one request", async () => {
  let calls = 0;
  healthResponder = async () => { calls++; return { ok: true, status: 200 }; };
  const results = await Promise.all([pingNow(), pingNow(), pingNow()]);
  assert.deepEqual(results, [true, true, true]);
  assert.equal(calls, 1, "concurrent pings share one request");
  assert.equal(getConnectivity().reachability, "online");
  assert.equal(getConnectivity().failures, 0);
});

test("health 5xx -> offline (server reachable but broken counts as offline)", async () => {
  healthResponder = async () => ({ ok: false, status: 503 });
  assert.equal(await pingNow(), false);
  assert.equal(getConnectivity().reachability, "offline");
  assert.ok(getConnectivity().failures >= 1);
});

test("health timeout/abort -> offline", async () => {
  healthResponder = async () => { throw Object.assign(new Error("aborted"), { name: "AbortError" }); };
  assert.equal(await pingNow(), false);
  assert.equal(getConnectivity().reachability, "offline");
});

test("sync does not flush when health check fails (captive portal / dead uplink)", async () => {
  await localFirstRepository.open();
  await localFirstRepository.wipe();
  syncV2Calls = 0;
  healthResponder = async () => ({ ok: false, status: 503 });
  await enqueueLocalFirst({
    entity: { type: "attendance", id: "se1:s1", sessionId: "se1", studentId: "s1" },
    kind: "upsert",
    payload: { status: "PRESENT" },
  });
  assert.equal(syncV2Calls, 0, "/api/sync/v2 never called while effectively offline");
  const ops = await localFirstRepository.listOutbox();
  assert.equal(ops.length, 1, "item retained");
  assert.equal(ops[0].status, "saved-on-device");

  // recovery: health ok again -> next sync flushes
  healthResponder = async () => ({ ok: true, status: 200 });
  (globalThis as { fetch: typeof fetch }).fetch = (async (url: unknown, init?: { body?: string }) => {
    const u = String(url);
    if (u.includes("/api/health")) return { ok: true, status: 200 } as Response;
    if (u.includes("/api/sync/v2")) {
      syncV2Calls++;
      const body = JSON.parse(init?.body || "{}");
      return { ok: true, status: 200, json: async () => ({ results: body.ops.map((o: any) => ({ opId: o.opId, status: "applied" })) }) } as Response;
    }
    return { ok: true, status: 200, json: async () => ({}) } as Response;
  }) as typeof fetch;
  assert.equal(await isEffectivelyOnline(), true);
  const { syncLocalFirst } = await import("./localfirst/sync");
  await syncLocalFirst();
  assert.ok(syncV2Calls >= 1, "flush resumes after health recovery");
  assert.equal((await localFirstRepository.listOutbox()).length, 0);
});

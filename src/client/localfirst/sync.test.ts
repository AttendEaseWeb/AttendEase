import test from "node:test";
import assert from "node:assert/strict";
import { indexedDB, IDBKeyRange } from "fake-indexeddb";

(globalThis as { indexedDB?: IDBFactory }).indexedDB = indexedDB as IDBFactory;
(globalThis as { IDBKeyRange?: typeof IDBKeyRange }).IDBKeyRange = IDBKeyRange;

const { localFirstRepository, applyPulledChanges } = await import("./sync");

test("applied_ops entity-level reconstruction -> local repository", async () => {
  await localFirstRepository.open();
  await applyPulledChanges([
    {
      op_id: "op1",
      result: "applied",
      entity_type: "attendance",
      entity_id: "se1:s1",
      entity: { type: "attendance", id: "se1:s1" },
      payload: { status: "PRESENT" },
      kind: "upsert",
      hlc: { wallMs: 1, counter: 0, deviceId: "d" },
    },
    { op_id: "op2", result: "rejected", entity_type: "attendance", entity_id: "x", payload: { status: "NOPE" } },
  ]);
  const list = (await localFirstRepository.listEntities("attendance")) as Array<{ id?: string; status?: string; reconstructedFromAppliedOp?: string; kind?: string }>;
  const found = list.find((x) => x.id === "se1:s1");
  assert.ok(found, "reconstructed attendance entity");
  assert.equal(found!.status, "PRESENT");
  assert.equal(found!.kind, "upsert");
  assert.equal(found!.reconstructedFromAppliedOp, "op1");
  assert.ok(!list.some((x) => x.id === "x"), "rejected op not applied");
});

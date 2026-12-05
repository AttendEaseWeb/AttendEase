import test from "node:test";
import assert from "node:assert/strict";
import { hasAppliedOp, markOp } from "./appliedOps";

// No Supabase in tests: durable applied_ops not available -> not applied (no in-memory fallback).
test("applied opId not marked when durable store unavailable; rejected/duplicate not applied", async () => {
  const opId = `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  assert.equal(await hasAppliedOp(opId), false);
  await markOp(opId, "u1", "attendance", "se1:s1", "applied");
  assert.equal(await hasAppliedOp(opId), false); // no in-memory fallback
  await markOp(opId, "u1", "attendance", "se1:s1", "rejected", "forged");
  assert.equal(await hasAppliedOp(opId), false); // rejected retryable, not applied
  await markOp(opId, "u1", "attendance", "se1:s1", "duplicate");
  assert.equal(await hasAppliedOp(opId), false); // only result='applied' counts
});

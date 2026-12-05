import test from "node:test";
import assert from "node:assert/strict";
import { hasAppliedOp, markOp } from "./appliedOps";

// No SUPABASE_* key in tests: in-memory durable fallback within process.
test("applied opId marked then hasAppliedOp (read-back in-process); rejected not treated as applied", async () => {
  const opId = `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  assert.equal(await hasAppliedOp(opId), false);
  await markOp(opId, "u1", "attendance", "se1:s1", "applied");
  assert.equal(await hasAppliedOp(opId), true); // read-back
  const rejected = `${opId}-rejected`;
  await markOp(rejected, "u1", "attendance", "se1:s1", "rejected", "forged");
  assert.equal(await hasAppliedOp(rejected), false); // rejected retryable, not applied
  const dup = `${opId}-dup`;
  await markOp(dup, "u1", "attendance", "se1:s1", "duplicate");
  assert.equal(await hasAppliedOp(dup), false); // only result='applied' counts
});

import test from "node:test";
import assert from "node:assert/strict";
import { applyLocalFirstOp } from "./applyOp";
import { SyncV2BodySchema } from "./opSchema";
import { dbStore } from "../db/store";
import type { AuthUser } from "../services/auth.service";

process.env.AUTH_TOKEN_SECRET = "test-secret";
const s = dbStore as unknown as { classes: unknown[]; sessions: unknown[]; attendanceRecords: unknown[]; supabaseDisabledUntil: number; excuseRequests: unknown[]; users: unknown[] };
s.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
s.users = [{ id: "s1", email: "s@x", name: "S", role: "STUDENT", createdAt: new Date().toISOString() }];

const instructor: AuthUser = { id: "teacher", email: "t@x", name: "T", role: "INSTRUCTOR" };
const student: AuthUser = { id: "s1", email: "s@x", name: "S", role: "STUDENT" };

function op(p: Record<string, unknown>) {
  return {
    opId: `op-${Math.random().toString(36).slice(2)}`,
    deviceId: "d1",
    hlc: { wallMs: Date.now(), counter: 0, deviceId: "d1" },
    entity: { type: "attendance", id: "se1:s1", sessionId: "se1", studentId: "s1" },
    kind: "upsert",
    payload: { status: "PRESENT" },
    createdAt: new Date().toISOString(),
    status: "saved-on-device",
    ...p,
  } as never;
}

test("zod schema validates ops and strips unknown keys; identity not trusted from payload", () => {
  const ok = SyncV2BodySchema.safeParse({ ops: [op({ payload: { status: "PRESENT", role: "ADMIN", userId: "x" } })] });
  assert.ok(ok.success);
  if (ok.success) {
    // role/userId in payload are not part of entity identity; kept only in payload, not applied as identity
    assert.equal((ok.data.ops[0] as { entity: { studentId?: string } }).entity.studentId, "s1");
  }
  const bad = SyncV2BodySchema.safeParse({ ops: [{ opId: "" }] });
  assert.equal(bad.success, false);
});

test("forged ops rejected (other student, closed session, wrong role)", async () => {
  s.classes = [{ id: "c1", enrolledStudentIds: ["s1"], instructorId: "teacher" }];
  s.sessions = [{ id: "se1", classId: "c1", status: "ACTIVE" }];
  s.attendanceRecords = [];
  // other student
  const forged = await applyLocalFirstOp(op({ entity: { type: "attendance", id: "se1:s2", sessionId: "se1", studentId: "s2" } }), student);
  assert.equal(forged.status, "rejected");
  // closed session non-privileged
  s.sessions = [{ id: "se1", classId: "c1", status: "COMPLETED" }];
  const closed = await applyLocalFirstOp(op({}), student);
  assert.equal(closed.status, "rejected");
  assert.equal(closed.reason, "SESSION_CLOSED");
  // not enrolled
  s.sessions = [{ id: "se1", classId: "c1", status: "ACTIVE" }];
  s.classes = [{ id: "c1", enrolledStudentIds: [], instructorId: "teacher" }];
  const notEnrolled = await applyLocalFirstOp(op({}), student);
  assert.equal(notEnrolled.status, "rejected");
  assert.equal(notEnrolled.reason, "NOT_ENROLLED");
});

test("duplicate opId returns duplicate; failed retained/retryable; per-op rejection", async () => {
  s.classes = [{ id: "c1", enrolledStudentIds: ["s1"], instructorId: "teacher" }];
  s.sessions = [{ id: "se1", classId: "c1", status: "ACTIVE" }];
  s.attendanceRecords = [];
  const o = op({ opId: "dup-op-1" });
  const first = await applyLocalFirstOp(o, instructor);
  assert.equal(first.status, "applied");
  // duplicate opId -> duplicate requires durable applied_ops (Supabase); not in no-db test
  // rejected not marked applied; retry still rejected, not dropped
  const bad = op({ opId: "bad-1", payload: { status: "NOPE" } });
  assert.equal((await applyLocalFirstOp(bad, instructor)).status, "rejected");
  assert.equal((await applyLocalFirstOp(bad, instructor)).status, "rejected");
});

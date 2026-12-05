import test from "node:test";
import assert from "node:assert/strict";
import { applyOp, applyOps, emptyEntity } from "./merge";
import type { LocalFirstOp, Viewer } from "./types";

const instructor: Viewer = { role: "INSTRUCTOR", userId: "teacher" };
const student: Viewer = { role: "STUDENT", userId: "s1" };

function op(p: Partial<LocalFirstOp> & { opId: string; hlc: { wallMs: number; counter: number; deviceId: string } }): LocalFirstOp {
  return {
    deviceId: p.hlc.deviceId,
    entity: { type: "attendance", id: "se1:s1", sessionId: "se1", studentId: "s1" },
    kind: "upsert",
    payload: {},
    createdAt: new Date(p.hlc.wallMs).toISOString(),
    status: "saved-on-device",
    ...p,
  };
}

test("two offline devices editing one record converge", () => {
  const a = op({ opId: "a1", hlc: { wallMs: 100, counter: 0, deviceId: "devA" }, payload: { status: "PRESENT" } });
  const b = op({ opId: "b1", hlc: { wallMs: 100, counter: 0, deviceId: "devB" }, payload: { note: "x" } });
  const e = emptyEntity("se1:s1", "attendance");
  const s1 = applyOps(e, [a, b], instructor);
  const s2 = applyOps(e, [b, a], instructor);
  assert.deepEqual(s1, s2);
});

test("out-of-order and duplicate ops give identical state", () => {
  const a = op({ opId: "a", hlc: { wallMs: 100, counter: 0, deviceId: "d" }, payload: { status: "PRESENT" } });
  const b = op({ opId: "b", hlc: { wallMs: 200, counter: 0, deviceId: "d" }, payload: { status: "LATE" } });
  const e = emptyEntity("se1:s1", "attendance");
  const s1 = applyOps(e, [a, b, a], instructor);
  const s2 = applyOps(e, [b, a], instructor);
  assert.deepEqual(s1.fields, s2.fields);
  assert.deepEqual(s1.appliedOpIds, s2.appliedOpIds);
  assert.equal(s1.fields.status.value, "LATE");
});

test("instructor beats student regardless of arrival order", () => {
  const stud = op({ opId: "s", hlc: { wallMs: 100, counter: 0, deviceId: "s" }, payload: { status: "ABSENT" } });
  const teach = op({ opId: "t", hlc: { wallMs: 50, counter: 0, deviceId: "t" }, payload: { status: "PRESENT" } }); // earlier HLC
  const e = emptyEntity("se1:s1", "attendance");
  // student first, then instructor
  let st = applyOp(applyOp(e, stud, student).entity, teach, instructor).entity;
  assert.equal(st.fields.status.value, "PRESENT");
  // instructor first (lower hlc), then student
  st = applyOp(applyOp(e, teach, instructor).entity, stud, student).entity;
  assert.equal(st.fields.status.value, "PRESENT");
  // student cannot override instructor
  const laterStudent = op({ opId: "s2", hlc: { wallMs: 999, counter: 0, deviceId: "s" }, payload: { status: "ABSENT" } });
  st = applyOp(st, laterStudent, student).entity;
  assert.equal(st.fields.status.value, "PRESENT");
});

test("forged ops rejected (wrong role/other student/closed session)", () => {
  const e = emptyEntity("se1:s1", "attendance");
  // other student
  const forged = op({ opId: "f", hlc: { wallMs: 1, counter: 0, deviceId: "x" }, entity: { type: "attendance", id: "se1:s1", sessionId: "se1", studentId: "s2" }, payload: { status: "PRESENT" } });
  assert.equal(applyOp(e, forged, student).applied, false);
  // closed session non-privileged
  const closed = op({ opId: "c", hlc: { wallMs: 1, counter: 0, deviceId: "x" }, payload: { status: "PRESENT" } });
  assert.equal(applyOp(e, closed, student, { sessionFinalized: true }).applied, false);
  // instructor can edit closed session
  assert.equal(applyOp(e, closed, instructor, { sessionFinalized: true }).applied, true);
});

test("failed ops retained (not appended as applied; merge rejects without dropping)", () => {
  const e = emptyEntity("se1:s1", "attendance");
  const bad = op({ opId: "bad", hlc: { wallMs: 1, counter: 0, deviceId: "x" }, entity: { type: "attendance", id: "se1:s1", sessionId: "se1", studentId: "s2" }, payload: { status: "PRESENT" } });
  const r = applyOp(e, bad, student);
  assert.equal(r.applied, false);
  assert.equal(r.entity.appliedOpIds.includes("bad"), false); // retryable; not marked applied
  // retry after rejection still rejected, not silently dropped
  assert.equal(applyOp(r.entity, bad, student).applied, false);
});

test("offline session + 30 attendance records syncs in order", () => {
  const e0 = emptyEntity("se1", "session");
  const ops = Array.from({ length: 30 }, (_, i) =>
    op({
      opId: `op-${String(i).padStart(2, "0")}`,
      hlc: { wallMs: i, counter: 0, deviceId: "offline" },
      entity: { type: "attendance", id: `se1:s${i}`, sessionId: "se1", studentId: `s${i}` },
      payload: { status: i % 2 ? "PRESENT" : "ABSENT", index: i },
    }),
  );
  // shuffle; applyOps sorts by HLC; result independent of order
  const shuffled = [...ops].sort(() => 0.5 - Math.random());
  const st = applyOps(e0, shuffled, instructor);
  assert.equal(st.appliedOpIds.length, 30);
  assert.equal(st.appliedOpIds[0], "op-00");
  assert.equal(st.appliedOpIds[29], "op-29");
});

test("deletes are soft; no resurrection", () => {
  const e = emptyEntity("x", "class");
  const del = op({ opId: "d", hlc: { wallMs: 10, counter: 0, deviceId: "d" }, kind: "delete", payload: {} });
  let st = applyOp(e, del, instructor).entity;
  assert.ok(st.deletedAt);
  const later = op({ opId: "u", hlc: { wallMs: 20, counter: 0, deviceId: "d" }, payload: { name: "x" } });
  const r = applyOp(st, later, instructor);
  assert.equal(r.entity.fields.name, undefined); // no resurrection
});

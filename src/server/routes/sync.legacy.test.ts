import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";

const s = null as unknown as {
  supabaseDisabledUntil: number; users: unknown[]; classes: unknown[]; sessions: unknown[]; attendanceRecords: unknown[];
};

async function setup() {
  const { dbStore } = await import("../db/store");
  const store = dbStore as unknown as typeof s;
  store.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
  store.users = [
    { id: "adm", role: "ADMIN", email: "adm@x", name: "Admin", createdAt: new Date().toISOString() },
    { id: "i1", role: "INSTRUCTOR", email: "i1@x", name: "I1", createdAt: new Date().toISOString() },
    { id: "i2", role: "INSTRUCTOR", email: "i2@x", name: "I2", createdAt: new Date().toISOString() },
    { id: "stu1", role: "STUDENT", email: "stu1@x", name: "Stu1", studentId: "LRN-1", createdAt: new Date().toISOString() },
    { id: "stu2", role: "STUDENT", email: "stu2@x", name: "Stu2", studentId: "LRN-2", createdAt: new Date().toISOString() },
  ];
  store.classes = [
    { id: "c1", name: "C1", instructorId: "i1", enrolledStudentIds: ["stu1", "stu2"], subjects: [], createdAt: new Date().toISOString() },
  ];
  store.sessions = [
    { id: "sess1", classId: "c1", subject: "Math", date: "2026-12-09", status: "ACTIVE", createdAt: new Date().toISOString() },
  ];
  store.attendanceRecords = [];
  const { appRef } = await import("../../../server");
  const { createToken } = await import("../services/auth.service");
  return { app: appRef!, createToken: createToken as (u: { id: string; email: string; name: string; role: string }) => string };
}

const admin = { id: "adm", email: "adm@x", name: "Admin", role: "ADMIN" };
const inst1 = { id: "i1", email: "i1@x", name: "I1", role: "INSTRUCTOR" };
const inst2 = { id: "i2", email: "i2@x", name: "I2", role: "INSTRUCTOR" };
const stu1 = { id: "stu1", email: "stu1@x", name: "Stu1", role: "STUDENT" };

const manualOp = (id: string, studentId = "stu1") => ({
  id, url: "/api/attendance/manual", method: "POST",
  payload: { sessionId: "sess1", studentId, status: "PRESENT" },
});

test("legacy /api/sync: instructor syncs own-class attendance (not admin-only)", async () => {
  const { app, createToken } = await setup();
  const res = await request(app)
    .post("/api/sync")
    .set("Authorization", `Bearer ${createToken(inst1)}`)
    .send({ operations: [manualOp("op-inst1")] });
  assert.equal(res.status, 200);
  assert.equal(res.body.results[0].status, "success");
});

test("legacy /api/sync: other instructor + student-for-other are per-op errors, nothing applied", async () => {
  const { app, createToken } = await setup();
  const other = await request(app)
    .post("/api/sync")
    .set("Authorization", `Bearer ${createToken(inst2)}`)
    .send({ operations: [manualOp("op-inst2")] });
  assert.equal(other.body.results[0].status, "error");
  assert.match(String(other.body.results[0].error), /forbidden/i);

  const forged = await request(app)
    .post("/api/sync")
    .set("Authorization", `Bearer ${createToken(stu1)}`)
    .send({ operations: [manualOp("op-forged", "stu2")] });
  assert.equal(forged.body.results[0].status, "error");

  const createUser = await request(app)
    .post("/api/sync")
    .set("Authorization", `Bearer ${createToken(inst1)}`)
    .send({ operations: [{ id: "op-cu", url: "/api/users", method: "POST", payload: { name: "X", studentId: "LRN-9" } }] });
  assert.equal(createUser.body.results[0].status, "error", "user creation stays admin-only");
});

test("legacy /api/sync: replaying the same op id is skipped (idempotent)", async () => {
  const { app, createToken } = await setup();
  const h = { Authorization: `Bearer ${createToken(admin)}` };
  const first = await request(app).post("/api/sync").set(h).send({ operations: [manualOp("op-dup")] });
  assert.equal(first.body.results[0].status, "success");
  // simulate dropped response: client retries the identical batch
  const second = await request(app).post("/api/sync").set(h).send({ operations: [manualOp("op-dup")] });
  assert.equal(second.body.results[0].status, "skipped");
  assert.equal(second.body.results[0].reason, "duplicate");
});

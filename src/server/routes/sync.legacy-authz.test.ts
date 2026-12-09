import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";

async function setup() {
  const { dbStore } = await import("../db/store");
  const store = dbStore as unknown as {
    supabaseDisabledUntil: number; users: unknown[]; classes: Array<Record<string, unknown>>;
    sessions: unknown[]; attendanceRecords: unknown[];
  };
  store.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
  store.users = [
    { id: "adm", role: "ADMIN", email: "adm@x", name: "Admin", createdAt: new Date().toISOString() },
    { id: "i1", role: "INSTRUCTOR", email: "i1@x", name: "I1", createdAt: new Date().toISOString() },
    { id: "i2", role: "INSTRUCTOR", email: "i2@x", name: "I2", createdAt: new Date().toISOString() },
    { id: "stu1", role: "STUDENT", email: "stu1@x", name: "Stu1", studentId: "LRN-1", createdAt: new Date().toISOString() },
    { id: "stu2", role: "STUDENT", email: "stu2@x", name: "Stu2", studentId: "LRN-2", createdAt: new Date().toISOString() },
  ];
  store.classes = [
    { id: "c1", sectionName: "A", instructorId: "i1", instructorName: "I1", gradeLevel: 8, category: "JUNIOR_HIGH", enrolledStudentIds: ["stu1"], subjects: [], createdAt: new Date().toISOString() },
    { id: "c2", sectionName: "B", instructorId: "i2", instructorName: "I2", gradeLevel: 8, category: "JUNIOR_HIGH", enrolledStudentIds: ["stu2"], subjects: [], createdAt: new Date().toISOString() },
  ];
  store.sessions = [
    { id: "sess1", classId: "c1", subject: "Math", date: "2026-12-09", startTime: "08:00 AM", endTime: "09:30 AM", status: "ACTIVE", allowGeofence: false, createdAt: new Date().toISOString() },
  ];
  store.attendanceRecords = [];
  const { appRef } = await import("../../../server");
  const { createToken } = await import("../services/auth.service");
  return { app: appRef!, token: createToken as (u: object) => string, store };
}

const adm = { id: "adm", email: "adm@x", name: "Admin", role: "ADMIN" };
const i1 = { id: "i1", email: "i1@x", name: "I1", role: "INSTRUCTOR" };
const i2 = { id: "i2", email: "i2@x", name: "I2", role: "INSTRUCTOR" };
const stu1 = { id: "stu1", email: "stu1@x", name: "Stu1", role: "STUDENT" };

const sync = (app: any, token: string, operations: unknown[]) =>
  request(app).post("/api/sync").set("Authorization", `Bearer ${token}`).send({ operations });

test("student: manual mark forbidden even for self; check-in for another forbidden", async () => {
  const { app, token } = await setup();
  const manualSelf = await sync(app, token(stu1), [
    { id: "az-m1", url: "/api/attendance/manual", method: "POST", payload: { sessionId: "sess1", studentId: "stu1", status: "PRESENT" } },
  ]);
  assert.equal(manualSelf.body.results[0].status, "error");
  assert.match(String(manualSelf.body.results[0].error), /Forbidden/);

  const checkinOther = await sync(app, token(stu1), [
    { id: "az-c1", url: "/api/attendance/checkin", method: "POST", payload: { sessionId: "sess1", studentId: "stu2" } },
  ]);
  assert.equal(checkinOther.body.results[0].status, "error");
  assert.match(String(checkinOther.body.results[0].error), /Forbidden/);
});

test("student: self check-in allowed; spoofed userId field ignored", async () => {
  const { app, token, store } = await setup();
  const res = await sync(app, token(stu1), [
    { id: "az-c2", url: "/api/attendance/checkin", method: "POST", payload: { sessionId: "sess1", studentId: "stu1", userId: "adm", instructorId: "adm" } },
  ]);
  assert.equal(res.body.results[0].status, "success");
  assert.equal(store.attendanceRecords.length, 1);
  assert.equal((store.attendanceRecords[0] as any).studentId, "stu1");
});

test("student cannot create or delete users via sync", async () => {
  const { app, token } = await setup();
  const create = await sync(app, token(stu1), [
    { id: "az-u1", url: "/api/users", method: "POST", payload: { name: "Evil", studentId: "LRN-9" } },
  ]);
  assert.equal(create.body.results[0].status, "error");
  const del = await sync(app, token(stu1), [
    { id: "az-u2", url: "/api/users/stu2", method: "DELETE", payload: {} },
  ]);
  assert.equal(del.body.results[0].status, "error");
  assert.match(String(del.body.results[0].error), /Forbidden/);
});

test("instructor: cannot create session/class for another instructor; cannot edit other's class", async () => {
  const { app, token } = await setup();
  const sess = await sync(app, token(i1), [
    { id: "az-s1", url: "/api/sessions", method: "POST", payload: { id: "sess-x", classId: "c2", subject: "Math", date: "2026-12-09", startTime: "08:00 AM", endTime: "09:30 AM" } },
  ]);
  assert.equal(sess.body.results[0].status, "error");

  const cls = await sync(app, token(i1), [
    { id: "az-cl1", url: "/api/classes", method: "POST", payload: { id: "cls-x", sectionName: "X", instructorId: "i2", instructorName: "I2", gradeLevel: 8 } },
  ]);
  assert.equal(cls.body.results[0].status, "error");

  const put = await sync(app, token(i1), [
    { id: "az-cl2", url: "/api/classes/c2", method: "PUT", payload: { sectionName: "Hijacked" } },
  ]);
  assert.equal(put.body.results[0].status, "error");

  const del = await sync(app, token(i1), [
    { id: "az-cl3", url: "/api/classes/c2", method: "DELETE", payload: {} },
  ]);
  assert.equal(del.body.results[0].status, "error");
});

test("instructor PUT own class: payload instructorId cannot reassign ownership", async () => {
  const { app, token, store } = await setup();
  const res = await sync(app, token(i1), [
    { id: "az-cl4", url: "/api/classes/c1", method: "PUT", payload: { sectionName: "A2", instructorId: "adm" } },
  ]);
  assert.equal(res.body.results[0].status, "error", "mirrors REST PUT guard");
  assert.match(String(res.body.results[0].error), /Forbidden/);
  const cls = store.classes.find((c) => c.id === "c1")!;
  assert.equal(cls.instructorId, "i1", "ownership unchanged by payload");
  assert.equal(cls.sectionName, "A", "rejected op applied nothing");
});

test("replayed op id from another user is skipped, payload never re-applied", async () => {
  const { app, token, store } = await setup();
  const first = await sync(app, token(adm), [
    { id: "az-dup", url: "/api/attendance/manual", method: "POST", payload: { sessionId: "sess1", studentId: "stu1", status: "PRESENT" } },
  ]);
  assert.equal(first.body.results[0].status, "success");
  // student replays the same client id with a forged payload (mark stu2 absent)
  const replay = await sync(app, token(stu1), [
    { id: "az-dup", url: "/api/attendance/manual", method: "POST", payload: { sessionId: "sess1", studentId: "stu2", status: "ABSENT" } },
  ]);
  assert.equal(replay.body.results[0].status, "skipped");
  assert.equal(store.attendanceRecords.length, 1);
  assert.equal((store.attendanceRecords[0] as any).studentId, "stu1");
});

test("mismatched payload: instructor manual mark for non-enrolled student still rejected by service", async () => {
  const { app, token } = await setup();
  const res = await sync(app, token(i1), [
    { id: "az-m2", url: "/api/attendance/manual", method: "POST", payload: { sessionId: "sess1", studentId: "stu2", status: "PRESENT" } },
  ]);
  assert.equal(res.body.results[0].status, "error");
});

test("unauthenticated sync request is 401", async () => {
  const { app } = await setup();
  const res = await request(app).post("/api/sync").send({ operations: [] });
  assert.equal(res.status, 401);
});

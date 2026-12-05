import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createToken, type AuthUser } from "../services/auth.service";
import { dbStore } from "../db/store";

process.env.NODE_ENV = "test";
process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";

const ROLES = ["unauthenticated", "student", "other-student", "instructor-own", "instructor-other", "admin"] as const;
type R = (typeof ROLES)[number];
function tok(r: R): string | undefined {
  const map: Record<R, AuthUser | undefined> = {
    unauthenticated: undefined,
    student: { id: "s1", email: "s1@x", name: "s1", role: "STUDENT" },
    "other-student": { id: "s2", email: "s2@x", name: "s2", role: "STUDENT" },
    "instructor-own": { id: "i1", email: "i1@x", name: "i1", role: "INSTRUCTOR" },
    "instructor-other": { id: "i2", email: "i2@x", name: "i2", role: "INSTRUCTOR" },
    admin: { id: "adm", email: "a@x", name: "a", role: "ADMIN" },
  };
  const u = map[r]; return u ? createToken(u) : undefined;
}

async function setup() {
  const s = dbStore as unknown as { supabaseDisabledUntil: number; classes: unknown[]; users: unknown[]; sessions: unknown[] };
  s.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
  s.classes = [
    { id: "c1", instructorId: "i1", instructorName: "I1", sectionName: "A", gradeLevel: 7, category: "JUNIOR_HIGH", subjects: [], enrolledStudentIds: ["s1"], totalStudents: 1, description: "", createdAt: new Date().toISOString() },
    { id: "c2", instructorId: "i2", instructorName: "I2", sectionName: "B", gradeLevel: 7, category: "JUNIOR_HIGH", subjects: [], enrolledStudentIds: ["s2"], totalStudents: 1, description: "", createdAt: new Date().toISOString() },
  ];
  s.users = [
    { id: "s1", role: "STUDENT", email: "s1@x", name: "s1", createdAt: new Date().toISOString() },
    { id: "s2", role: "STUDENT", email: "s2@x", name: "s2", createdAt: new Date().toISOString() },
    { id: "i1", role: "INSTRUCTOR", email: "i1@x", name: "i1", createdAt: new Date().toISOString() },
    { id: "i2", role: "INSTRUCTOR", email: "i2@x", name: "i2", createdAt: new Date().toISOString() },
    { id: "adm", role: "ADMIN", email: "a@x", name: "a", createdAt: new Date().toISOString() },
  ];
  s.sessions = [];
  const { appRef } = await import("../../../server");
  return appRef!;
}

test("role matrix x route (unauthenticated/student/other-student/instructor-own/instructor-other/admin)", async () => {
  const a = await setup();
  const call = (r: R, m: string, p: string, body: Record<string, unknown> = {}) => {
    const req = (request(a) as any)[m.toLowerCase()](p).send(body);
    const t = tok(r); return t ? req.set("Authorization", `Bearer ${t}`) : req;
  };

  for (const r of ROLES) {
    // unauthenticated rejected
    if (r === "unauthenticated") {
      const out = await call(r, "POST", "/api/attendance/checkin", { sessionId: "x", studentId: "s1" });
      assert.equal(out.status, 401); continue;
    }
    // every authenticated role passes auth
    const authCheck = await call(r, "GET", "/api/attendance", {});
    assert.notEqual(authCheck.status, 401);
  }

  // admin-only users
  for (const r of ROLES) {
    const out = await call(r, "GET", "/api/users", {});
    if (r === "admin") assert.notEqual(out.status, 403);
    else assert.equal(out.status, r === "unauthenticated" ? 401 : 403, `GET /api/users ${r}`);
  }

  // instructor-or-admin on owned class c1
  for (const r of ROLES) {
    const out = await call(r, "POST", "/api/classes/c1/enroll", { studentId: "s1" });
    if (r === "admin" || r === "instructor-own") assert.notEqual(out.status, 403, `enroll ${r} -> ${out.status}`);
    else assert.equal(out.status, r === "unauthenticated" ? 401 : 403, `enroll ${r} -> ${out.status}`);
  }

  // instructor-other blocked on c1
  {
    const out = await call("instructor-other", "PUT", "/api/classes/c1", { sectionName: "x" });
    assert.equal(out.status, 403);
  }

  // check-in only as self + enrolled
  {
    const other = await call("other-student", "POST", "/api/attendance/checkin", { sessionId: "x", studentId: "s1" });
    assert.equal(other.status, 403); // cannot check in as s1
  }
  {
    const self = await call("student", "POST", "/api/attendance/checkin", { sessionId: "x", studentId: "s1" });
    assert.notEqual(self.status, 401); assert.notEqual(self.status, 403); // self; not enrolled-check blocking auth
  }

  // excuse studentId from req.user; students create only own
  {
    const out = await call("student", "POST", "/api/excuses", { studentId: "s2", classId: "c1", reason: "x", dateOfAbsence: "2026-01-01" });
    assert.equal(out.status, 403); // cannot create for s2
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createToken, type AuthUser } from "../services/auth.service";
import { dbStore } from "../db/store";

process.env.NODE_ENV = "test";
process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";

const admin: AuthUser = { id: "adm", email: "admin@x", name: "Admin", role: "ADMIN" };
const instructor: AuthUser = { id: "i1", email: "i1@x", name: "I1", role: "INSTRUCTOR" };

async function setup() {
  const s = dbStore as unknown as { supabaseDisabledUntil: number; users: unknown[] };
  s.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
  s.users = [
    { id: "adm", role: "ADMIN", email: "admin@x", name: "Admin", createdAt: new Date().toISOString() },
    { id: "taken", role: "STUDENT", email: "taken@x", name: "Taken", studentId: "LRN-1", createdAt: new Date().toISOString() },
  ];
  const { appRef } = await import("../../../server");
  return appRef!;
}

function post(app: Parameters<typeof request>[0], token: string, body: Record<string, unknown>) {
  return request(app)
    .post("/api/users")
    .set("Authorization", `Bearer ${token}`)
    .send(body);
}

test("admin creates a student with only a name and LRN (no email/password)", async () => {
  const app = await setup();
  const token = createToken(admin);

  const res = await post(app, token, { name: "Jane Student", studentId: "LRN-999" });
  assert.equal(res.status, 201);
  assert.equal(res.body.role, "STUDENT");
  assert.equal(res.body.studentId, "LRN-999");
  assert.equal(res.body.email, "lrn-999@students.attendease.local");

  const dup = await post(app, token, { name: "Other", studentId: "LRN-999" });
  assert.equal(dup.status, 409);
  assert.match(String(dup.body.error?.message ?? dup.body.error), /Student ID already exists/i);

  const generated = await post(app, token, { name: "No LRN" });
  assert.equal(generated.status, 201);
  assert.match(generated.body.studentId, /^STU-\d{6}$/);
});

test("staff accounts still require email and password", async () => {
  const app = await setup();
  const token = createToken(admin);

  assert.equal((await post(app, token, { name: "Teacher", role: "INSTRUCTOR" })).status, 400);
  assert.equal(
    (await post(app, token, { name: "Teacher", role: "INSTRUCTOR", email: "t@x" })).status,
    400,
  );
  assert.equal(
    (await post(app, token, { name: "Teacher", role: "INSTRUCTOR", email: "t@x", password: "12345" })).status,
    400,
  );
  const duplicate = await post(app, token, {
    name: "Teacher",
    role: "INSTRUCTOR",
    email: "TAKEN@x",
    password: "password123",
  });
  assert.equal(duplicate.status, 409);
});

test("POST /api/users rejects bad roles and non-admin callers", async () => {
  const app = await setup();
  const token = createToken(admin);

  assert.equal((await post(app, token, { name: "X", role: "SUPERUSER" })).status, 400);
  assert.equal((await post(app, token, { name: "X" })).status, 201);

  const forbidden = await post(app, createToken(instructor), { name: "X", studentId: "LRN-2" });
  assert.equal(forbidden.status, 403);
});

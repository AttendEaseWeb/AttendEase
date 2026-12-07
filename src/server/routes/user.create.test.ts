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

test("POST /api/users rejects incomplete admin creation payloads", async () => {
  const app = await setup();
  const token = createToken(admin);
  const base = { name: "New Student", email: "new.student@x", password: "password123" };

  assert.equal((await post(app, token, { email: base.email, password: base.password })).status, 400);
  assert.equal((await post(app, token, { name: base.name, password: base.password })).status, 400);
  assert.equal((await post(app, token, { name: base.name, email: base.email })).status, 400);
  assert.equal(
    (await post(app, token, { ...base, password: "12345" })).status,
    400,
  );
  assert.equal(
    (await post(app, token, { ...base, role: "SUPERUSER" })).status,
    400,
  );

  const duplicate = await post(app, token, { ...base, email: "TAKEN@x" });
  assert.equal(duplicate.status, 409);
  assert.match(String(duplicate.body.error?.message), /already exists/i);
});

test("POST /api/users is admin-only", async () => {
  const app = await setup();
  const out = await post(app, createToken(instructor), {
    name: "New Student",
    email: "new.student@x",
    password: "password123",
  });
  assert.equal(out.status, 403);
});

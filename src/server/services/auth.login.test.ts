import test from "node:test";
import assert from "node:assert/strict";
import { AuthService, verifyToken } from "./auth.service";
import { dbStore } from "../db/store";

process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";

const s = dbStore as unknown as { supabaseDisabledUntil: number; users: unknown[] };
s.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
s.users = [
  { id: "s1", name: "Student One", email: "s1@x", role: "STUDENT", studentId: "LRN-123", createdAt: new Date().toISOString() },
  { id: "i1", name: "Instructor One", email: "i1@x", role: "INSTRUCTOR", studentId: "EMP-1", createdAt: new Date().toISOString() },
  { id: "a1", name: "Admin One", email: "a1@x", role: "ADMIN", createdAt: new Date().toISOString() },
];

test("students sign in with their LRN only", async () => {
  const res = await AuthService.login({ lrn: "LRN-123" });
  assert.equal(res.user.id, "s1");
  const payload = verifyToken(res.token);
  assert.equal(payload?.id, "s1");
  assert.equal(payload?.role, "STUDENT");

  await assert.rejects(
    () => AuthService.login({ lrn: "LRN-404" }),
    (e: any) => e.statusCode === 401,
  );
});

test("LRN login does not open staff accounts", async () => {
  await assert.rejects(
    () => AuthService.login({ lrn: "EMP-1" }),
    (e: any) => e.statusCode === 401,
  );
});

test("staff email login still requires a password", async () => {
  await assert.rejects(
    () => AuthService.login({ email: "a1@x" }),
    (e: any) => e.statusCode === 401,
  );
});

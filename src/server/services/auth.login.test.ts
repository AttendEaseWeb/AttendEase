import test from "node:test";
import assert from "node:assert/strict";

process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";
// Load .env before the Supabase clients are created.
try { (process as { loadEnvFile?: (p: string) => void }).loadEnvFile?.(".env"); } catch { /* */ }

const { AuthService, verifyToken } = await import("./auth.service");
const { dbStore } = await import("../db/store");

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

test("staff password login uses the auth client, not the service-role data client", async (t) => {
  // Signing in on the data client attaches that user's session to it, so later
  // admin writes run as `authenticated` and fail with "permission denied".
  const db = await import("../db/supabase");
  if (!db.supabase || !db.supabaseAuth) return t.skip("Supabase not configured");

  const authMock = t.mock.method(db.supabaseAuth.auth, "signInWithPassword", async () => ({
    data: { session: { access_token: "auth-client-token" }, user: null },
    error: null,
  }) as never);
  const dataMock = t.mock.method(db.supabase.auth, "signInWithPassword", async () => {
    throw new Error("data client must never sign in");
  });

  const res = await AuthService.login({ email: "a1@x", password: "password123" });
  assert.equal(res.token, "auth-client-token");
  assert.equal(authMock.mock.callCount(), 1);
  assert.equal(dataMock.mock.callCount(), 0);
});

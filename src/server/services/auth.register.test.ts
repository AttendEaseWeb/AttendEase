import test from "node:test";
import assert from "node:assert/strict";
import { AuthService } from "./auth.service";
import { dbStore } from "../db/store";

process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";
try { (process as { loadEnvFile?: (p: string) => void }).loadEnvFile?.(".env"); } catch { /* */ }

const s = dbStore as unknown as { supabaseDisabledUntil: number; users: unknown[] };
s.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
s.users = [{ id: "s1", name: "Student One", email: "s1@x", role: "STUDENT", studentId: "LRN-123", createdAt: new Date().toISOString() }];

const base = { name: "Student One", email: "new@x", password: "pw", role: "STUDENT" as const };

test("registration hardening: roster (LRN+name) OR admin-issued invite; reject otherwise", async () => {
  // neither roster nor invite -> 403
  await assert.rejects(() => AuthService.register({ ...base, studentId: "LRN-999" }), (e: any) => e.statusCode === 403);
  // unknown LRN + no invite -> 403
  await assert.rejects(() => AuthService.register({ ...base, studentId: "nope" }), (e: any) => e.statusCode === 403);
  // roster LRN match but wrong name -> 403
  await assert.rejects(() => AuthService.register({ ...base, name: "Wrong Name", studentId: "LRN-123" }), (e: any) => e.statusCode === 403);
  // no studentId + no invite -> 403
  await assert.rejects(() => AuthService.register({ ...base }), (e: any) => e.statusCode === 403);
  // invite code mismatch -> 403 (roster not matched)
  await assert.rejects(() => AuthService.register({ ...base, studentId: "x", inviteCode: "bad" }), (e: any) => e.statusCode === 403);
  // no self-registration instructor/admin even with roster/invite
  await assert.rejects(() => AuthService.register({ ...base, role: "INSTRUCTOR" as const, studentId: "LRN-123" }), (e: any) => e.statusCode === 403);
  await assert.rejects(() => AuthService.register({ ...base, role: "ADMIN" as const }), (e: any) => e.statusCode === 403);
});

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import request from "supertest";
import { createClient } from "@supabase/supabase-js";

// Server must not listen / start Vite when imported under test.
process.env.NODE_ENV = "test";
process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";
// load .env BEFORE any env-reading module is imported (non-overriding)
try {
  (process as { loadEnvFile?: (p: string) => void }).loadEnvFile?.(".env");
} catch {
  /* no .env; rely on real environment */
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY; // server-only; never VITE_*
const hasSupabase = Boolean(supabaseUrl && serviceKey);

type AuthUser = { id: string; email: string; name: string; role: "STUDENT" | "INSTRUCTOR" | "ADMIN" };

function forgeToken(user: AuthUser, role: string, secret: string): string {
  // valid shape + claims but invalid signature -> must be rejected
  const payload = {
    id: user.id,
    email: user.email,
    name: user.name,
    role,
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

test(
  "GET /api/sync/v2/pull per-role scope; forged/unauthenticated rejected; temp rows cleaned up",
  { skip: !hasSupabase },
  async (t) => {
    const { appRef } = await import("../../../server");
    const { createToken } = await import("../services/auth.service");
    const app = appRef;
    assert.ok(app, "appRef exposed");

    const admin = createClient(supabaseUrl!, serviceKey!);
    const run = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    const prefix = `tmp-lf-${run}`;

    const studentA: AuthUser = { id: `${prefix}-student-a`, email: `${prefix}-a@example.test`, name: "Tmp A", role: "STUDENT" };
    const studentB: AuthUser = { id: `${prefix}-student-b`, email: `${prefix}-b@example.test`, name: "Tmp B", role: "STUDENT" };
    const instructor1: AuthUser = { id: `${prefix}-instructor-1`, email: `${prefix}-i1@example.test`, name: "Tmp I1", role: "INSTRUCTOR" };
    const instructor2: AuthUser = { id: `${prefix}-instructor-2`, email: `${prefix}-i2@example.test`, name: "Tmp I2", role: "INSTRUCTOR" };
    const adminUser: AuthUser = { id: `${prefix}-admin`, email: `${prefix}-admin@example.test`, name: "Tmp Admin", role: "ADMIN" };

    const classA = `${prefix}-class-a`;
    const classB = `${prefix}-class-b`;
    const opIds = {
      studentA: `${prefix}-op-student-a`,
      studentB: `${prefix}-op-student-b`,
      instructor1: `${prefix}-op-instructor-1`,
      instructor2: `${prefix}-op-instructor-2`,
    };

    const users = [studentA, studentB, instructor1, instructor2, adminUser];
    const createdUsers: string[] = [];
    const createdClasses: string[] = [];
    const createdOps: string[] = [];

    t.after(async () => {
      if (createdOps.length) await admin.from("applied_ops").delete().in("op_id", createdOps);
      if (createdClasses.length) await admin.from("class_sections").delete().in("id", createdClasses);
      if (createdUsers.length) await admin.from("users").delete().in("id", createdUsers);
    });

    // temporary users via service key
    const { error: userErr } = await admin
      .from("users")
      .insert(users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role })));
    assert.ifError(userErr);
    createdUsers.push(...users.map((u) => u.id));

    // temporary classes: classA owned by instructor1, classB owned by instructor2
    const classRow = (id: string, instructorId: string, instructorName: string) => ({
      id,
      sectionName: `Tmp ${id}`,
      gradeLevel: 7,
      category: "JUNIOR_HIGH",
      subjects: [],
      instructorId,
      instructorName,
      description: "",
      enrolledStudentIds: [],
      totalStudents: 0,
    });
    const { error: classErr } = await admin
      .from("class_sections")
      .insert([classRow(classA, instructor1.id, instructor1.name), classRow(classB, instructor2.id, instructor2.name)]);
    assert.ifError(classErr);
    createdClasses.push(classA, classB);

    // temporary applied_ops rows (result='applied')
    const opRow = (op_id: string, user_id: string, class_id: string) => ({
      op_id,
      user_id,
      entity_type: "attendance",
      entity_id: `${class_id}:x`,
      result: "applied",
      class_id,
      applied_at: new Date().toISOString(),
    });
    const ops = [
      opRow(opIds.studentA, studentA.id, classA),
      opRow(opIds.studentB, studentB.id, classB),
      opRow(opIds.instructor1, instructor1.id, classA),
      opRow(opIds.instructor2, instructor2.id, classB),
    ];
    const { error: opErr } = await admin.from("applied_ops").insert(ops);
    assert.ifError(opErr);
    createdOps.push(...ops.map((o) => o.op_id));

    const ours = (rows: Array<{ op_id?: string }>) =>
      rows.filter((r) => String(r.op_id).startsWith(prefix)).map((r) => r.op_id).sort();
    const pull = (token?: string) => {
      const req = request(app).get("/api/sync/v2/pull");
      return token ? req.set("Authorization", `Bearer ${token}`) : req;
    };

    // unauthenticated rejected
    await pull().expect(401);
    // forged rejected: garbage token, bad signature, forged role escalation
    await pull("garbage.token").expect(401);
    await pull(forgeToken(studentA, "STUDENT", "wrong-secret")).expect(401);
    await pull(forgeToken(studentA, "ADMIN", "attacker")).expect(401);

    // STUDENT: own only
    const sRes = await pull(createToken(studentA)).expect(200);
    assert.deepEqual(ours(sRes.body.changes), [opIds.studentA].sort());
    assert.equal(sRes.body.scope, "STUDENT");

    // INSTRUCTOR: own classes only
    const iRes = await pull(createToken(instructor1)).expect(200);
    assert.deepEqual(ours(iRes.body.changes), [opIds.studentA, opIds.instructor1].sort());
    assert.equal(iRes.body.scope, "INSTRUCTOR");

    // second instructor isolated to own classes
    const i2Res = await pull(createToken(instructor2)).expect(200);
    assert.deepEqual(ours(i2Res.body.changes), [opIds.studentB, opIds.instructor2].sort());
    assert.equal(i2Res.body.scope, "INSTRUCTOR");

    // ADMIN: all
    const aRes = await pull(createToken(adminUser)).expect(200);
    assert.deepEqual(ours(aRes.body.changes), Object.values(opIds).sort());
    assert.equal(aRes.body.scope, "ADMIN");
  },
);

import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { requireAuth, requireRole } from "./auth";
import { createToken, verifyToken, type AuthUser } from "../services/auth.service";

process.env.AUTH_TOKEN_SECRET = "test-secret";
delete process.env.AUTH_ENFORCE;

const user: AuthUser = { id: "u1", email: "a@b.c", name: "A", role: "STUDENT" };

function res() {
  const r: { statusCode?: number; body?: unknown } = {};
  return {
    res: {
      status(c: number) {
        r.statusCode = c;
        return { json(b: unknown) { r.body = b; return r; } };
      },
    } as never,
    r,
  };
}

test("unauthenticated requests rejected", async () => {
  const { res: r, r: out } = res();
  let nextCalled = false;
  await requireAuth({ method: "GET", originalUrl: "/api/users", headers: {} } as never, r as never, () => { nextCalled = true; });
  assert.equal(out.statusCode, 401);
  assert.equal(nextCalled, false);
});

test("legacy unsigned base64 token rejected; forged signature rejected", () => {
  const legacy = Buffer.from(JSON.stringify({ id: "u1", role: "ADMIN" })).toString("base64");
  assert.equal(verifyToken(legacy), null);
  const t = createToken(user);
  const [body, sig] = t.split(".");
  assert.equal(verifyToken(`${body}.${sig}x`), null);
  assert.equal(verifyToken(`${body}.${Buffer.from("x").toString("base64url")}`), null);
});

test("signed expiring session accepted; role from server session not payload", () => {
  const t = createToken(user);
  const v = verifyToken(t);
  assert.ok(v);
  assert.equal(v!.role, "STUDENT");
  // forging role in payload without re-signing fails
  const [body, sig] = t.split(".");
  const forgedBody = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString("utf8")), role: "ADMIN" })).toString("base64url");
  assert.equal(verifyToken(`${forgedBody}.${sig}`), null);
});

test("expired token rejected", () => {
  const t = createToken(user);
  // re-sign an expired payload with correct secret
  const payload = { id: "u1", email: "a@b.c", name: "A", role: "STUDENT", issuedAt: new Date(0).toISOString(), expiresAt: new Date(1).toISOString() };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", "test-secret").update(body).digest("base64url");
  assert.equal(verifyToken(`${body}.${sig}`), null);
  assert.ok(verifyToken(t)); // sanity
});

test("public routes exempt; /api/health + /api/auth/login + /api/auth/register", async () => {
  for (const path of ["/api/health", "/api/auth/login", "/api/auth/register"]) {
    const { res: r } = res();
    let nextCalled = false;
    await requireAuth({ method: "GET", originalUrl: path, headers: {} } as never, r as never, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
  }
});

test("authenticated request attaches server-derived user; cross-role denied", async () => {
  const t = createToken(user);
  const { res: r } = res();
  const req: { method: string; originalUrl: string; headers: Record<string, string>; user?: AuthUser } = { method: "GET", originalUrl: "/api/users", headers: { authorization: `Bearer ${t}` } };
  let nextCalled = false;
  await requireAuth(req as never, r as never, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(req.user!.role, "STUDENT");

  // cross-role/owner access denied
  const { res: r2, r: out2 } = res();
  let adminNext = false;
  requireRole("ADMIN")(req as never, r2 as never, () => { adminNext = true; });
  assert.equal(out2.statusCode, 403);
  assert.equal(adminNext, false);
});

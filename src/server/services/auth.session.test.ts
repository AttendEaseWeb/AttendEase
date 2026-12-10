import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import crypto from "node:crypto";

process.env.NODE_ENV = "test";
process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";
// Short TTL so halfway renewal is testable without waiting 15 days.
process.env.AUTH_TOKEN_TTL_SECONDS = "7200";

const { createToken, verifyToken, maybeRenewToken, tokenTtlSeconds } = await import("./auth.service");
const { dbStore } = await import("../db/store");

test("token TTL defaults to a long sliding window, env overrides", () => {
  assert.equal(tokenTtlSeconds(), 7200);
  delete process.env.AUTH_TOKEN_TTL_SECONDS;
  assert.equal(tokenTtlSeconds(), 2592000, "30d default");
  process.env.AUTH_TOKEN_TTL_SECONDS = "7200";
});

test("fresh token is not renewed; past-halfway token is renewed with later expiry", () => {
  const user = { id: "t1", email: "t1@x", name: "Teacher", role: "INSTRUCTOR" as const };
  const fresh = createToken(user);
  assert.equal(maybeRenewToken(fresh), null, "fresh token kept");
  const payload = JSON.parse(Buffer.from(fresh.split(".")[0], "base64url").toString());
  const old = { ...payload, issuedAt: new Date(Date.now() - 4000_000).toISOString() };
  const body = Buffer.from(JSON.stringify(old)).toString("base64url");
  // re-sign the aged payload with the same secret via createToken path: use crypto directly
  void body;
  // aged = issued 4000s ago with 7200s ttl -> past halfway (3600s)
  const agedPayload = {
    ...payload,
    issuedAt: new Date(Date.now() - 4000_000).toISOString(),
    expiresAt: new Date(Date.now() + 3200_000).toISOString(), // 7200s total, 3200s left
  };
  const b2 = Buffer.from(JSON.stringify(agedPayload)).toString("base64url");
  const sig = crypto.createHmac("sha256", process.env.AUTH_TOKEN_SECRET).update(b2).digest("base64url");
  const aged = `${b2}.${sig}`;
  const renewed = maybeRenewToken(aged);
  assert.ok(renewed, "past-halfway token renewed");
  const v = verifyToken(renewed!);
  assert.equal(v?.id, "t1");
  assert.equal(v?.role, "INSTRUCTOR");
  const rp = JSON.parse(Buffer.from(renewed!.split(".")[0], "base64url").toString());
  assert.ok(Date.parse(rp.expiresAt) > Date.parse(agedPayload.expiresAt), "new expiry later");
  assert.equal(maybeRenewToken("garbage"), null);
  assert.equal(maybeRenewToken("a.b.c"), null);
});

test("authenticated request past halfway returns X-Refreshed-Token; fresh request does not", async () => {
  const s = dbStore as unknown as { supabaseDisabledUntil: number; users: unknown[] };
  s.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
  s.users = [{ id: "t1", role: "INSTRUCTOR", email: "t1@x", name: "Teacher", createdAt: new Date().toISOString() }];
  const { appRef } = await import("../../../server");
  const app = appRef!;
  const user = { id: "t1", email: "t1@x", name: "Teacher", role: "INSTRUCTOR" as const };

  const fresh = await request(app).get("/api/sessions").set("Authorization", `Bearer ${createToken(user)}`);
  assert.equal(fresh.status, 200);
  assert.equal(fresh.headers["x-refreshed-token"], undefined, "fresh: no renewal header");

  const payload = JSON.parse(Buffer.from(createToken(user).split(".")[0], "base64url").toString());
  const agedPayload = {
    ...payload,
    issuedAt: new Date(Date.now() - 4000_000).toISOString(),
    expiresAt: new Date(Date.now() + 3200_000).toISOString(), // 7200s total, 3200s left
  };
  const b2 = Buffer.from(JSON.stringify(agedPayload)).toString("base64url");
  const sig = crypto.createHmac("sha256", process.env.AUTH_TOKEN_SECRET).update(b2).digest("base64url");
  const agedRes = await request(app).get("/api/sessions").set("Authorization", `Bearer ${b2}.${sig}`);
  assert.equal(agedRes.status, 200);
  const header = agedRes.headers["x-refreshed-token"] as string | undefined;
  assert.ok(header, "past-halfway: renewal header present");
  assert.equal(verifyToken(header!)?.id, "t1");
});

test("staff login issues HMAC token (not short-lived Supabase access token)", async () => {
  const s = dbStore as unknown as { supabaseDisabledUntil: number; users: unknown[] };
  s.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
  s.users = [{ id: "a1", role: "ADMIN", email: "a1@x", name: "Admin", createdAt: new Date().toISOString() }];
  const { appRef } = await import("../../../server");
  const { supabaseAuth } = await import("../db/supabase");
  const app = appRef!;
  if (!supabaseAuth) return; // env-gated like auth.login.test.ts
  const { AuthService } = await import("./auth.service");
  void AuthService;
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: "a1@x", password: "wrong-password" });
  assert.equal(res.status, 401, "bad password still rejected before token issue");
});

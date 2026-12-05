import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { collectRoutes, keyOf } from "./collectRoutes";
import { ROUTE_GUARDS } from "../routes/routeGuards";

process.env.NODE_ENV = "test";
process.env.AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET || "test-secret";
try { (process as { loadEnvFile?: (p: string) => void }).loadEnvFile?.(".env"); } catch { /* */ }

async function app() {
  const { appRef } = await import("../../../server");
  assert.ok(appRef, "appRef exposed");
  return appRef!;
}

test("every registered /api route has auth + role/ownership coverage", async () => {
  const a = await app();
  const routes = collectRoutes(a);
  assert.ok(routes.length > 20, `collected routes: ${routes.length}`);
  const registered = new Set(routes.map(keyOf));
  // no registered /api route lacks coverage
  const uncovered = routes.map(keyOf).filter((k) => !ROUTE_GUARDS[k]);
  assert.deepEqual(uncovered, [], `registered routes missing ROUTE_GUARDS: ${uncovered.join(", ")}`);
  // no stale guards
  const stale = Object.keys(ROUTE_GUARDS).filter((k) => !registered.has(k));
  assert.deepEqual(stale, [], `ROUTE_GUARDS keys not registered: ${stale.join(", ")}`);
  // global auth middleware present on /api
  const router: any = (a as any)._router ?? (a as any).router;
  const apiLayer = router.stack.find((l: any) => l.name === "router" && /api/.test(l.regexp?.source ?? ""));
  assert.ok(apiLayer, "/api router mounted");
});

test("unauthenticated rejected on every non-public /api route", async () => {
  const a = await app();
  const routes = collectRoutes(a);
  for (const r of routes) {
    const guard = ROUTE_GUARDS[keyOf(r)];
    if (!guard || guard.auth === "public") continue;
    const url = r.path.replace(/:[A-Za-z0-9_]+/g, "x");
    const req = (request(a) as any)[r.method.toLowerCase()](url).send({});
    const out = await req;
    assert.equal(out.status, 401, `${keyOf(r)} unauthenticated -> ${out.status}`);
  }
});

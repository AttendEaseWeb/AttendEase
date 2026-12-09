import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("service worker: app shell only; no PII API cache; local-first disables API cache + legacy sync", () => {
  const src = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
  // precache app shell
  assert.ok(/CORE_ASSETS/.test(src), "precache app shell");
  // local-first: no PII API caching + no legacy /api/sync
  assert.ok(/if \(localFirst\) return false/.test(src), "localFirst no API cache");
  assert.ok(/if \(localFirst\) return;/.test(src), "localFirst no legacy SW sync");
  // when caching API at all, only non-PII classes/sessions
  assert.ok(/\^\\\/api\\\/\(classes\|sessions\)/.test(src) || /api\\\/\(classes\|sessions\)/.test(src), "only classes/sessions API cache");
  assert.ok(/precache-manifest\.json/.test(src), "install reads build precache manifest");
  // no PII API cached
  for (const pii of ["/api/users", "/api/attendance", "/api/excuses", "/api/sync", "/api/auth"]) {
    const cacheLines = src.split("\n").filter((l) => l.includes("cache.put") || l.includes("caches.open(API_CACHE_NAME"));
    assert.ok(!cacheLines.some((l) => l.includes(pii)), `no ${pii} API cache`);
  }
});

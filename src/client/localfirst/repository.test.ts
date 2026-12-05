import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { indexedDB, IDBKeyRange } from "fake-indexeddb";

// fake-indexeddb
(globalThis as { indexedDB?: IDBFactory }).indexedDB = indexedDB as IDBFactory;
(globalThis as { IDBKeyRange?: typeof IDBKeyRange }).IDBKeyRange = IDBKeyRange;

const { LocalFirstRepository } = await import("./repository");

test("repository over IndexedDB: outbox enqueue, failed retained + retry, ack, wipe", async () => {
  const repo = new LocalFirstRepository();
  await repo.open();
  const op = {
    opId: "op1",
    deviceId: "d",
    hlc: { wallMs: 1, counter: 0, deviceId: "d" },
    entity: { type: "attendance" as const, id: "se1:s1" },
    kind: "upsert" as const,
    payload: { status: "PRESENT" },
    createdAt: new Date().toISOString(),
    status: "saved-on-device" as const,
  };
  await repo.enqueue(op);
  assert.equal((await repo.listOutbox()).length, 1);
  await repo.markStatus("op1", "failed", "x");
  assert.equal((await repo.listOutbox())[0].status, "failed"); // failed not deleted
  assert.equal((await repo.listOutbox()).length, 1);
  await repo.retry("op1");
  assert.equal((await repo.listOutbox())[0].status, "saved-on-device"); // retry
  await repo.markStatus("op1", "syncing");
  await repo.ackOp("op1"); // clear only after server ack
  assert.equal((await repo.listOutbox()).length, 0);
  await repo.enqueue(op);
  await repo.wipe(); // logout wipe
  assert.equal((await repo.listOutbox()).length, 0);
});

test("no direct fetch / IndexedDB in UI components when local-first", () => {
  const root = join(process.cwd(), "src", "client", "components");
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith(".tsx") || name.endsWith(".ts")) {
        const src = readFileSync(p, "utf8");
        // `offlineCapableFetch(`/`uploadExcusePhoto(` are not direct fetch
        if (/\bfetch\s*\(/.test(src) || /\bindexedDB\b/.test(src)) offenders.push(p);
      }
    }
  };
  walk(root);
  assert.deepEqual(offenders, []);
});

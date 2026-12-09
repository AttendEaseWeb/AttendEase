import { advanceHlc, hlcCompare, type HLC } from "./hlc";
import type { LocalFirstOp } from "./types";

const DB_NAME = "attendease-localfirst";
const VERSION = 1;
const STORES = ["entities", "outbox", "applied", "meta"] as const;

// Repository over IndexedDB. UI never touches fetch/IndexedDB directly.
export class LocalFirstRepository {
  private db: IDBDatabase | null = null;

  async open(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    this.db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        for (const store of STORES) {
          if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: store === "outbox" ? "opId" : "key" });
        }
      };
    });
    return this.db;
  }

  private async tx(store: (typeof STORES)[number], mode: IDBTransactionMode) {
    const db = await this.open();
    return db.transaction(store, mode).objectStore(store);
  }

  async get<T>(store: (typeof STORES)[number], key: string): Promise<T | undefined> {
    const s = await this.tx(store, "readonly");
    return await new Promise((resolve, reject) => {
      const r = s.get(key);
      r.onsuccess = () => {
        const row = r.result as T | undefined;
        // Non-outbox stores are written as { key, value } wrappers (see put());
        // unwrap so callers (deviceId/hlc/cursor) get the stored value, not the wrapper.
        if (store !== "outbox" && row && typeof row === "object" && "value" in (row as Record<string, unknown>) && (row as { key?: unknown }).key === key) {
          return resolve((row as unknown as { value: T }).value);
        }
        resolve(row);
      };
      r.onerror = () => reject(r.error);
    });
  }

  async put(store: (typeof STORES)[number], key: string, value: unknown): Promise<void> {
    const s = await this.tx(store, "readwrite");
    await new Promise<void>((resolve, reject) => {
      const r = s.put(store === "outbox" ? value : { key, value });
      r.onsuccess = () => resolve();
      r.onerror = () => reject(r.error);
    });
  }

  async delete(store: (typeof STORES)[number], key: string): Promise<void> {
    const s = await this.tx(store, "readwrite");
    await new Promise<void>((resolve, reject) => {
      const r = s.delete(key);
      r.onsuccess = () => resolve();
      r.onerror = () => reject(r.error);
    });
  }

  async enqueue(op: LocalFirstOp): Promise<void> {
    await this.put("outbox", op.opId, op); // never store credentials
  }

  async upsertEntity(type: string, id: string, value: Record<string, unknown>): Promise<void> {
    await this.put("entities", `${type}:${id}`, { ...value, type, id });
  }

  async listEntities(type?: string): Promise<unknown[]> {
    const s = await this.tx("entities", "readonly");
    const all = await new Promise<unknown[]>((resolve, reject) => {
      const r = s.getAll();
      r.onsuccess = () => resolve((r.result as unknown[]) || []);
      r.onerror = () => reject(r.error);
    });
    const values = all.map((row) => (row as { value?: unknown }).value ?? row);
    return type ? values.filter((v) => (v as { type?: string }).type === type) : values;
  }

  async listOutbox(): Promise<LocalFirstOp[]> {
    const s = await this.tx("outbox", "readonly");
    return await new Promise((resolve, reject) => {
      const r = s.getAll();
      r.onsuccess = () => {
        // IndexedDB getAll() returns keyPath (random opId) order; sync must
        // replay in enqueue (HLC) order.
        const rows = (r.result as LocalFirstOp[]) || [];
        rows.sort((a, b) =>
          a.hlc && b.hlc ? hlcCompare(a.hlc, b.hlc) : String(a.createdAt).localeCompare(String(b.createdAt)),
        );
        resolve(rows);
      };
      r.onerror = () => reject(r.error);
    });
  }

  async markStatus(opId: string, status: LocalFirstOp["status"], lastError?: string): Promise<void> {
    const op = await this.get<LocalFirstOp>("outbox", opId);
    if (!op) return; // failed ops are never deleted
    await this.put("outbox", opId, { ...op, status, lastError });
  }

  async retry(opId: string): Promise<void> {
    await this.markStatus(opId, "saved-on-device");
  }

  async ackOp(opId: string): Promise<void> {
    await this.delete("outbox", opId); // only after server acknowledgment
  }

  async getDeviceId(): Promise<string> {
    const existing = await this.get<string>("meta", "deviceId");
    if (existing) return existing;
    const id = crypto.randomUUID();
    await this.put("meta", "deviceId", id);
    return id;
  }

  async nextHlc(deviceId: string): Promise<HLC> {
    const prev = (await this.get<HLC>("meta", "hlc")) ?? { wallMs: 0, counter: 0, deviceId };
    const hlc = advanceHlc({ ...prev, deviceId });
    await this.put("meta", "hlc", hlc);
    return hlc;
  }

  async setCursor(cursor: string): Promise<void> {
    await this.put("meta", "cursor", cursor);
  }

  async getCursor(): Promise<string | undefined> {
    return await this.get<string>("meta", "cursor");
  }

  async setLastSyncedAt(iso: string): Promise<void> {
    await this.put("meta", "lastSyncedAt", iso);
  }

  async getLastSyncedAt(): Promise<string | undefined> {
    return await this.get<string>("meta", "lastSyncedAt");
  }

  // Import legacy IndexedDB sync-queue once; clear only after server ack.
  async importOldOutboxOnce(acked: (op: LocalFirstOp) => Promise<boolean>): Promise<number> {
    if (await this.get<boolean>("meta", "legacyImported")) return 0;
    let imported = 0;
    try {
      const legacyDb = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open("AttendEaseOfflineDB", 1);
        r.onerror = () => reject(r.error);
        r.onsuccess = () => resolve(r.result);
      });
      if (legacyDb.objectStoreNames.contains("sync-queue")) {
        const items = await new Promise<unknown[]>((resolve, reject) => {
          const tx = legacyDb.transaction("sync-queue", "readonly");
          const req = tx.objectStore("sync-queue").getAll();
          req.onsuccess = () => resolve((req.result as unknown[]) || []);
          req.onerror = () => reject(req.error);
        });
        const deviceId = await this.getDeviceId();
        for (const raw of items) {
          const item = raw as Record<string, unknown>;
          const op: LocalFirstOp = {
            opId: String(item.id ?? crypto.randomUUID()),
            deviceId,
            hlc: await this.nextHlc(deviceId),
            entity: { type: "class", id: String((item.payload as Record<string, unknown>)?.classId ?? item.id ?? "unknown") },
            kind: "upsert",
            payload: (item.payload as Record<string, unknown>) ?? {},
            createdAt: new Date().toISOString(),
            status: "saved-on-device",
          };
          await this.enqueue(op);
          imported++;
        }
      }
      // clear old store only after server acknowledgment of every imported op
      const ok = await acked({} as LocalFirstOp);
      if (ok) {
        await new Promise<void>((resolve, reject) => {
          const tx = legacyDb.transaction("sync-queue", "readwrite");
          const req = tx.objectStore("sync-queue").clear();
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
        await this.put("meta", "legacyImported", true);
      }
      legacyDb.close();
    } catch {
      // keep old data; retry later
    }
    return imported;
  }

  // Wipe local data on logout; no PII/credentials retained.
  async wipe(): Promise<void> {
    const db = await this.open();
    for (const store of STORES) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        const req = tx.objectStore(store).clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    }
  }
}

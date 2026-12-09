import { LocalFirstRepository } from "./repository";
import { clearOfflineReadCacheAndMeta } from "../utils/offlineCache";
import { closeOfflineDB, openOfflineDB, SYNC_QUEUE_STORE } from "../utils/offlineDb";
import type { LocalFirstOp } from "./types";

export type SyncPhase = "saved-on-device" | "syncing" | "synced" | "failed";

export interface SyncState {
  phase: SyncPhase;
  lastSyncedAt?: string;
  failed: number;
  pendingCount?: number;
  lastError?: string;
}

const repo = new LocalFirstRepository();
export const localFirstRepository = repo;
let listeners = new Set<(s: SyncState) => void>();
let current: SyncState = { phase: "saved-on-device", failed: 0, pendingCount: 0 };
let fallbackSyncHandler: ((includeFailed: boolean) => Promise<SyncState>) | null = null;

export function registerFallbackSyncHandler(
  handler: (includeFailed: boolean) => Promise<SyncState>,
): void {
  fallbackSyncHandler = handler;
}

export function updateExternalSyncState(patch: Partial<SyncState>): SyncState {
  current = { ...current, ...patch };
  for (const fn of listeners) fn(current);
  return current;
}

export function getSyncState(): SyncState {
  return current;
}

export function subscribeSyncState(fn: (s: SyncState) => void): () => void {
  listeners.add(fn);
  fn(current);
  return () => listeners.delete(fn);
}

function emit(patch: Partial<SyncState>) {
  current = { ...current, ...patch };
  for (const fn of listeners) fn(current);
}

function authHeaders(): Record<string, string> {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("attendease_token") : null;
  return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

// Push pending outbox to /api/sync/v2; retain failed; set synced + last-synced.
export async function syncLocalFirst(): Promise<SyncState> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    emit({ phase: "saved-on-device", failed: (await repo.listOutbox()).length });
    return current;
  }
  const ops = (await repo.listOutbox()).filter((o) => o.status !== "syncing");
  if (ops.length === 0) {
    emit({ phase: "synced", failed: 0, pendingCount: 0, lastError: undefined });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("attendease:synced"));
    }
    return current;
  }
  emit({ phase: "syncing", pendingCount: ops.length, lastError: undefined });
  await Promise.all(ops.map((o) => repo.markStatus(o.opId, "syncing")));
  try {
    const res = await fetch("/api/sync/v2", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ ops, cursor: await repo.getCursor() }),
    });
    const body = await res.json().catch(() => null);
    const results: { opId: string; status: string; reason?: string }[] = body?.results ?? [];
    for (const op of ops) {
      const r = results.find((x) => x.opId === op.opId);
      if (r?.status === "applied" || r?.status === "duplicate") {
        await repo.ackOp(op.opId); // clear only after server acknowledgment
      } else {
        await repo.markStatus(op.opId, "failed", r?.reason ?? `sync failed (${res.status})`); // failed retained + retryable
      }
    }
    const remaining = await repo.listOutbox();
    const failed = remaining.filter((o) => o.status === "failed").length;
    const lastSyncedAt = new Date().toISOString();
    await repo.setLastSyncedAt(lastSyncedAt);
    emit({
      phase: failed ? "failed" : "synced",
      lastSyncedAt,
      failed,
      pendingCount: remaining.length,
    });
    if (!failed && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("attendease:synced"));
      window.dispatchEvent(new CustomEvent("attendance-updated"));
    }
  } catch (error) {
    for (const op of ops) await repo.markStatus(op.opId, "failed", error instanceof Error ? error.message : "sync failed");
    emit({
      phase: "failed",
      failed: ops.length,
      pendingCount: ops.length,
      lastError: error instanceof Error ? error.message : "sync failed",
    });
  }
  return current;
}

// Reconstruct local entities from applied_ops (payload + entity + kind).
export async function applyPulledChanges(changes: Array<Record<string, unknown>>): Promise<void> {
  for (const c of changes ?? []) {
    if (c.result && c.result !== "applied") continue;
    const entity = (c.entity ?? {}) as { type?: string; id?: string };
    const type = (entity.type ?? c.entity_type) as string | undefined;
    const id = (entity.id ?? c.entity_id) as string | undefined;
    if (!type || !id) continue;
    const valid = ["attendance", "roster", "class", "session", "excuse", "user"];
    if (!valid.includes(type)) continue;
    await repo.upsertEntity(type, id, {
      ...((c.payload ?? {}) as Record<string, unknown>),
      id,
      kind: c.kind ?? null,
      hlc: c.hlc ?? null,
      entityType: type,
      reconstructedFromAppliedOp: c.op_id ?? null,
    });
  }
}

// Incremental pull by server cursor; role scope enforced server-side.
export async function pullLocalFirst(): Promise<unknown> {
  const cursor = await repo.getCursor();
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("attendease_token") : null;
  const res = await fetch(`/api/sync/v2/pull?cursor=${encodeURIComponent(cursor ?? "")}`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!res.ok) throw new Error(`pull failed ${res.status}`);
  const body = await res.json();
  if (body?.cursor) await repo.setCursor(String(body.cursor));
  await repo.setLastSyncedAt(new Date().toISOString());
  const changes = body?.changes ?? [];
  await applyPulledChanges(changes); // applied_ops entity-level reconstruction
  return changes;
}

export async function retryFailed(): Promise<SyncState> {
  if (fallbackSyncHandler && typeof import.meta !== "undefined" && (import.meta as { env?: Record<string, string> }).env?.VITE_LOCAL_FIRST !== "true") {
    return fallbackSyncHandler(true);
  }
  const failed = (await repo.listOutbox()).filter((o) => o.status === "failed");
  await Promise.all(failed.map((o) => repo.retry(o.opId)));
  return syncLocalFirst();
}

export async function enqueueLocalFirst(op: Omit<LocalFirstOp, "opId" | "hlc" | "createdAt" | "status" | "deviceId"> & Partial<Pick<LocalFirstOp, "opId">>): Promise<SyncState> {
  const deviceId = await repo.getDeviceId();
  const hlc = await repo.nextHlc(deviceId);
  const full: LocalFirstOp = {
    opId: op.opId ?? crypto.randomUUID(),
    deviceId,
    hlc,
    entity: op.entity,
    kind: op.kind,
    payload: op.payload ?? {},
    createdAt: new Date().toISOString(),
    status: "saved-on-device",
  };
  await repo.enqueue(full);
  emit({ phase: "saved-on-device", pendingCount: (await repo.listOutbox()).length });
  return syncLocalFirst();
}

// Import legacy `sync-queue` once; clear old only after server ack.
export async function importLegacyOutboxOnce(): Promise<number> {
  return repo.importOldOutboxOnce(async () => {
    // clear legacy old store only after server acknowledgment of every imported op
    const state = await syncLocalFirst();
    return state.phase === "synced" && (state.failed ?? 0) === 0; // not on failed/saved-on-device
  });
}

export async function wipeLocalFirstOnLogout(): Promise<void> {
  await repo.wipe();
  await clearOfflineReadCacheAndMeta().catch(() => {});
  // also clear legacy offline queue and SW API cache on logout; no credentials/PII retained
  if (typeof indexedDB !== "undefined") {
    try {
      const db = await openOfflineDB();
      if (db.objectStoreNames.contains(SYNC_QUEUE_STORE)) {
        await new Promise<void>((resolve) => {
          const tx = db.transaction(SYNC_QUEUE_STORE, "readwrite");
          const req = tx.objectStore(SYNC_QUEUE_STORE).clear();
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
        });
      }
    } catch {
      // Ignore cleanup error
    }
    closeOfflineDB();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase("AttendEaseOfflineDB");
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  }
  if (typeof caches !== "undefined") {
    void caches.delete("attendease-api-cache-v1").catch(() => {});
  }
  emit({ phase: "saved-on-device", failed: 0, pendingCount: 0, lastSyncedAt: undefined, lastError: undefined });
}

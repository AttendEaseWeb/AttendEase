import { noteRequestFailure } from "../connectivity";
import { isEffectivelyOnline } from "../connectivity";
import { LocalFirstRepository } from "./repository";
import type { LocalFirstOp } from "./types";

export type SyncPhase = "saved-on-device" | "syncing" | "synced" | "failed";

export interface SyncState {
  phase: SyncPhase;
  lastSyncedAt?: string;
  failed: number;
  lastSyncedCount?: number;
}

const repo = new LocalFirstRepository();
export const localFirstRepository = repo;
let listeners = new Set<(s: SyncState) => void>();
let current: SyncState = { phase: "saved-on-device", failed: 0 };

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

export type FailureClass = "retryable" | "permanent";

/** Permanent failures (validation/permission/conflict) must not auto-retry forever. */
export function classifyFailure(reason?: string | null, httpStatus?: number): FailureClass {
  const r = (reason ?? "").trim();
  if (httpStatus === 401 || httpStatus === 408 || httpStatus === 429 || (httpStatus !== undefined && httpStatus >= 500)) return "retryable";
  if (httpStatus === 400 || httpStatus === 403 || httpStatus === 409 || httpStatus === 422) return "permanent";
  const m = r.match(/\((\d{3})\)\s*$/);
  if (m) return classifyFailure(undefined, Number(m[1]));
  if (/SESSION_CLOSED|NOT_ENROLLED|NO_SESSION|NO_CLASS|NO_STUDENT|BAD_STATUS|BAD_TRANSITION|NOT_FOUND|forged|append-only|unsupported|Forbidden|not enrolled|not found|Invalid/i.test(r)) {
    return "permanent";
  }
  return "retryable"; // network errors, timeouts, unknown 5xx-ish text
}

export interface SyncQueueItemView {
  source: "local" | "legacy";
  id: string;
  title: string;
  statusLabel: "pending" | "syncing" | "failed";
  retryable: boolean;
  errorText?: string;
  timestamp?: string;
}

function friendlyTitle(entity: LocalFirstOp["entity"], payload: Record<string, unknown>): string {
  const status = typeof payload.status === "string" ? payload.status.toLowerCase() : undefined;
  const who = typeof payload.studentId === "string" ? payload.studentId : entity.studentId;
  switch (entity.type) {
    case "attendance": return `Attendance${who ? ` for ${who}` : ""}${status ? ` — ${status}` : ""}`;
    case "class": return `Class ${entity.id}`;
    case "session": return `Session ${entity.id}`;
    case "roster": return `Roster change for class ${entity.classId ?? entity.id}`;
    case "excuse": return `Excuse ${entity.id}${status ? ` — ${status}` : ""}`;
    default: return `${entity.type} ${entity.id}`;
  }
}

async function readLegacyQueueItems(): Promise<Array<Record<string, any>>> {
  if (typeof indexedDB === "undefined") return [];
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("AttendEaseOfflineDB", 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("sync-queue")) req.result.createObjectStore("sync-queue", { keyPath: "id" });
      };
    });
    const rows = await new Promise<Array<Record<string, any>>>((resolve, reject) => {
      if (!db.objectStoreNames.contains("sync-queue")) return resolve([]);
      const r = db.transaction("sync-queue", "readonly").objectStore("sync-queue").getAll();
      r.onsuccess = () => resolve((r.result as Array<Record<string, any>>) || []);
      r.onerror = () => reject(r.error);
    });
    db.close();
    return rows;
  } catch { return []; }
}

/** Merged view of both queues for the Sync status screen. */
export async function listPendingOperations(): Promise<SyncQueueItemView[]> {
  const local = (await repo.listOutbox()).map((o) => ({
    source: "local" as const,
    id: o.opId,
    title: friendlyTitle(o.entity, o.payload ?? {}),
    statusLabel: (o.status === "synced" ? "pending" : o.status) as SyncQueueItemView["statusLabel"],
    retryable: o.status !== "failed" || classifyFailure(o.lastError) === "retryable",
    errorText: o.status === "failed" ? o.lastError : undefined,
    timestamp: o.createdAt,
  }));
  const legacy = (await readLegacyQueueItems()).map((it) => {
    const payload = (it.payload ?? {}) as Record<string, unknown>;
    const failed = it.status === "failed" || it.status === "failed-permanent";
    return {
      source: "legacy" as const,
      id: String(it.id),
      title: friendlyTitle(
        { type: "attendance", id: String(payload.id ?? it.id) } as LocalFirstOp["entity"],
        typeof it.url === "string" && it.url.includes("attendance") ? payload : {},
      ) + (typeof it.url === "string" ? ` (${it.method ?? "POST"} ${it.url})` : ""),
      statusLabel: (failed ? "failed" : "pending") as SyncQueueItemView["statusLabel"],
      retryable: it.status !== "failed-permanent" && classifyFailure(it.lastError as string | undefined) === "retryable",
      errorText: failed ? (it.lastError as string | undefined) : undefined,
      timestamp: it.timestamp ? new Date(Number(it.timestamp)).toISOString() : undefined,
    };
  });
  return [...local, ...legacy].sort((a, b) => String(a.timestamp ?? "").localeCompare(String(b.timestamp ?? "")));
}

// Push pending outbox to /api/sync/v2; retain failed; set synced + last-synced.
export async function syncLocalFirst(): Promise<SyncState> {
  if (!(await isEffectivelyOnline())) {
    emit({ phase: "saved-on-device", failed: (await repo.listOutbox()).length });
    return current;
  }
  const ops = (await repo.listOutbox()).filter(
    (o) => o.status !== "syncing" && !(o.status === "failed" && classifyFailure(o.lastError) === "permanent"),
  );
  if (ops.length === 0) {
    emit({ phase: "synced", failed: 0 });
    return current;
  }
  emit({ phase: "syncing" });
  await Promise.all(ops.map((o) => repo.markStatus(o.opId, "syncing")));
  try {
    const res = await fetch("/api/sync/v2", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ ops, cursor: await repo.getCursor() }),
    });
    if (res.status === 401) {
      // Session expired: pause (not failed). Items stay pending and resume
      // after re-login; lastSyncedAt is not stamped.
      for (const op of ops) await repo.markStatus(op.opId, "saved-on-device");
      emit({ phase: "saved-on-device", failed: 0 });
      return current;
    }
    const body = await res.json().catch(() => null);
    const results: { opId: string; status: string; reason?: string }[] = body?.results ?? [];
    let acked = 0;
    for (const op of ops) {
      const r = results.find((x) => x.opId === op.opId);
      if (r?.status === "applied" || r?.status === "duplicate") {
        await repo.ackOp(op.opId); // clear only after server acknowledgment
        acked++;
      } else {
        await repo.markStatus(op.opId, "failed", r?.reason ?? `sync failed (${res.status})`); // failed retained + retryable
      }
    }
    const failed = (await repo.listOutbox()).filter((o) => o.status === "failed").length;
    if (failed === 0) {
      const lastSyncedAt = new Date().toISOString();
      await repo.setLastSyncedAt(lastSyncedAt);
      emit({ phase: "synced", lastSyncedAt, failed, lastSyncedCount: acked });
    } else {
      emit({ phase: "failed", failed });
    }
  } catch (error) {
    noteRequestFailure();
    for (const op of ops) await repo.markStatus(op.opId, "failed", error instanceof Error ? error.message : "sync failed");
    emit({ phase: "failed", failed: ops.length });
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

export async function retryOp(opId: string): Promise<SyncState> {
  await repo.markStatus(opId, "saved-on-device", undefined);
  return syncLocalFirst();
}

export async function discardOp(opId: string): Promise<number> {
  await repo.delete("outbox", opId);
  return countPendingLocalFirst();
}

export async function retryFailed(): Promise<SyncState> {
  // Global retry only resets retryable failures; permanent ones wait for a
  // per-item Retry (explicit) or Discard on the Sync status screen.
  const failed = (await repo.listOutbox()).filter(
    (o) => o.status === "failed" && classifyFailure(o.lastError) === "retryable",
  );
  await Promise.all(failed.map((o) => repo.retry(o.opId)));
  return syncLocalFirst();
}

export async function enqueueLocalFirst(op: Omit<LocalFirstOp, "opId" | "hlc" | "createdAt" | "status" | "deviceId"> & Partial<Pick<LocalFirstOp, "opId">>): Promise<SyncState> {
  const deviceId = await repo.getDeviceId();
  const hlc = await repo.nextHlc(deviceId);
  // Editing a still-pending upsert updates the queued intent in place
  // (same opId) instead of appending a duplicate.
  if (op.kind === "upsert") {
    const existing = (await repo.listOutbox()).find(
      (o) => o.kind === "upsert" && o.entity.type === op.entity.type && o.entity.id === op.entity.id &&
        (o.status === "saved-on-device" || o.status === "failed"),
    );
    if (existing) {
      await repo.put("outbox", existing.opId, {
        ...existing, hlc, payload: op.payload ?? {}, createdAt: new Date().toISOString(),
        status: "saved-on-device", lastError: undefined,
      });
      emit({ phase: "saved-on-device" });
      return syncLocalFirst();
    }
  }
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
  emit({ phase: "saved-on-device" });
  return syncLocalFirst();
}

async function countLegacyQueue(): Promise<number> {
  if (typeof indexedDB === "undefined") return 0;
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("AttendEaseOfflineDB", 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("sync-queue")) req.result.createObjectStore("sync-queue", { keyPath: "id" });
      };
    });
    const count = await new Promise<number>((resolve, reject) => {
      if (!db.objectStoreNames.contains("sync-queue")) return resolve(0);
      const r = db.transaction("sync-queue", "readonly").objectStore("sync-queue").count();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    db.close();
    return count;
  } catch { return 0; }
}

/** Pending items across both queues (local-first outbox + legacy sync-queue). */
export async function countPendingLocalFirst(): Promise<number> {
  return (await repo.listOutbox()).length + (await countLegacyQueue());
}

/** Reflect the legacy queue in the shared sync indicator (legacy mode). */
export function noteLegacyPending(count: number): void {
  emit(count > 0 ? { phase: "saved-on-device", failed: 0 } : { phase: "synced", failed: 0 });
}

// Import legacy `sync-queue` once; clear old only after server ack.
export async function importLegacyOutboxOnce(): Promise<number> {
  return repo.importOldOutboxOnce(async () => {
    // clear legacy old store only after server acknowledgment of every imported op
    const state = await syncLocalFirst();
    return state.phase === "synced" && (state.failed ?? 0) === 0; // not on failed/saved-on-device
  });
}

export async function wipeLocalFirstOnLogout(): Promise<number> {
  // Never silently destroy unsynced work: refuse to wipe while anything is
  // pending, so items survive under the same user and are never flushed
  // under the next account. Returns the pending count (0 = wiped).
  const pending = await countPendingLocalFirst();
  if (pending > 0) return pending;
  await repo.wipe();
  // also clear legacy offline queue on logout; no credentials/PII retained
  if (typeof indexedDB !== "undefined") {
    indexedDB.deleteDatabase("AttendEaseOfflineDB");
  }
  return 0;
}

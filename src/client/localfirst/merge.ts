import { hlcCompare, type HLC } from "./hlc";
import type { LocalFirstOp, Viewer } from "./types";

export interface FieldValue {
  value: unknown;
  hlc: HLC;
  privileged: boolean; // instructor/admin write
  studentOnly?: boolean;
}

export interface MergedEntity {
  id: string;
  type: string;
  fields: Record<string, FieldValue>;
  deletedAt?: HLC;
  appliedOpIds: string[]; // dedup
  tombstones: Record<string, HLC>; // roster add/remove
}

function privileged(role: Viewer["role"]): boolean {
  return role === "ADMIN" || role === "INSTRUCTOR";
}

function hlcKey(h: HLC): string {
  return `${h.wallMs}:${h.counter}:${h.deviceId}`;
}

// LWW per field with HLC. Instructor/admin outranks student regardless of
// arrival order. Finalized sessions reject non-privileged edits. Deletes are
// soft; no resurrection. Out-of-order + duplicate ops are idempotent.
export function applyOp(
  entity: MergedEntity,
  op: LocalFirstOp,
  viewer: Viewer,
  opts: { sessionFinalized?: boolean } = {},
): { entity: MergedEntity; applied: boolean; reason?: string } {
  if (entity.appliedOpIds.includes(op.opId)) {
    return { entity, applied: false, reason: "duplicate" };
  }

  const priv = privileged(viewer.role);

  // identity is from `viewer`, never op payload; forged ops rejected
  if (!priv) {
    if (op.entity.type === "excuse" && op.kind === "transition" && op.entity.studentId !== viewer.userId) {
      return reject(entity, op, "forged");
    }
    if ((op.entity.type === "attendance" || op.entity.type === "excuse") && op.entity.studentId && op.entity.studentId !== viewer.userId) {
      return reject(entity, op, "forged");
    }
  }
  if (!priv && opts.sessionFinalized && op.entity.type === "attendance" && op.kind !== "transition") {
    return reject(entity, op, "SESSION_CLOSED");
  }

  const next: MergedEntity = {
    ...entity,
    fields: { ...entity.fields },
    tombstones: { ...entity.tombstones },
    appliedOpIds: [...entity.appliedOpIds, op.opId],
  };

  if (op.kind === "delete") {
    if (!entity.deletedAt || hlcCompare(op.hlc, entity.deletedAt) >= 0) {
      next.deletedAt = op.hlc;
    }
    return { entity: next, applied: true };
  }
  // no resurrection after delete (soft delete cannot be cleared)
  if (entity.deletedAt) return reject(entity, op, "deleted");

  if (op.kind === "add-tombstone" || op.kind === "remove-tombstone") {
    const key = String(op.payload?.key ?? op.entity.id);
    const existing = next.tombstones[key];
    if (!existing || hlcCompare(op.hlc, existing) > 0) {
      next.tombstones[key] = op.hlc;
    }
    return { entity: next, applied: true };
  }

  // upsert/transition per-field LWW
  for (const [field, value] of Object.entries(op.payload ?? {})) {
    const cur = next.fields[field];
    const incomingPriv = priv;
    if (cur) {
      // privileged writer outranks student regardless of HLC order
      if (cur.privileged && !incomingPriv) continue;
      if (!cur.privileged && incomingPriv) {
        next.fields[field] = { value, hlc: op.hlc, privileged: incomingPriv, studentOnly: !incomingPriv };
        continue;
      }
      if (hlcCompare(op.hlc, cur.hlc) <= 0) continue;
    }
    next.fields[field] = { value, hlc: op.hlc, privileged: incomingPriv, studentOnly: !incomingPriv };
  }

  return { entity: next, applied: true };
}

function reject(entity: MergedEntity, op: LocalFirstOp, reason: string) {
  // failed ops are never deleted; appliedOpIds not appended
  return { entity, applied: false, reason };
}

export function emptyEntity(id: string, type: string): MergedEntity {
  return { id, type, fields: {}, tombstones: {}, appliedOpIds: [] };
}

// Apply a batch in any order; result is independent of arrival order.
export function applyOps(
  initial: MergedEntity,
  ops: LocalFirstOp[],
  viewer: Viewer,
  opts: { sessionFinalized?: boolean } = {},
): MergedEntity {
  let state = initial;
  // sort by hlc for determinism; duplicates/out-of-order safe
  const sorted = [...ops].sort((a, b) => hlcCompare(a.hlc, b.hlc));
  for (const op of sorted) state = applyOp(state, op, viewer, opts).entity;
  return state;
}

export function hlcKeyOf(h: HLC): string {
  return hlcKey(h);
}

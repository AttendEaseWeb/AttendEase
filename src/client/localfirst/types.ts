import type { HLC } from "./hlc";

export type EntityType = "attendance" | "roster" | "class" | "session" | "excuse";
export type OpKind = "upsert" | "delete" | "add-tombstone" | "remove-tombstone" | "transition";
export type OpStatus = "saved-on-device" | "syncing" | "synced" | "failed";

export interface LocalFirstOp {
  opId: string;
  deviceId: string; // not a secret; identity comes from server session
  hlc: HLC;
  entity: { type: EntityType; id: string; classId?: string; sessionId?: string; studentId?: string };
  kind: OpKind;
  payload: Record<string, unknown>;
  createdAt: string;
  status: OpStatus;
  lastError?: string;
}

export interface Viewer {
  role: "ADMIN" | "INSTRUCTOR" | "STUDENT";
  userId: string; // from server session, never payload
}

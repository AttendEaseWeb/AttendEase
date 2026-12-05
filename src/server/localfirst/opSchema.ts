import { z } from "zod";

// Server-validated op schema. Identity (user id/role) is NEVER taken from
// payload; it comes from `req.user`. Unknown keys are stripped (not trusted).
export const HLCSchema = z.object({
  wallMs: z.number().finite(),
  counter: z.number().int().nonnegative(),
  deviceId: z.string().min(1),
});

export const EntitySchema = z.object({
  type: z.enum(["attendance", "roster", "class", "session", "excuse"]),
  id: z.string().min(1),
  classId: z.string().optional(),
  sessionId: z.string().optional(),
  studentId: z.string().optional(),
});

export const OpKindSchema = z.enum(["upsert", "delete", "add-tombstone", "remove-tombstone", "transition"]);

export const LocalFirstOpSchema = z.object({
  opId: z.string().min(1),
  deviceId: z.string().min(1),
  hlc: HLCSchema,
  entity: EntitySchema,
  kind: OpKindSchema,
  payload: z.record(z.string(), z.unknown()).default({}),
  createdAt: z.string(),
  status: z.enum(["saved-on-device", "syncing", "synced", "failed"]).default("saved-on-device"),
  lastError: z.string().optional(),
});

export const SyncV2BodySchema = z.object({
  ops: z.array(LocalFirstOpSchema).max(1000),
  cursor: z.string().optional(),
});

export type ServerLocalFirstOp = z.infer<typeof LocalFirstOpSchema>;

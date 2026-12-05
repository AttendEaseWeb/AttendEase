import { supabase } from "../db/supabase";

// Durable applied opIds in `applied_ops`. No in-memory fallback.

export type AppliedResult = "applied" | "rejected" | "duplicate";

export async function hasAppliedOp(opId: string): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { data, error } = await supabase
      .from("applied_ops")
      .select("op_id")
      .eq("op_id", opId)
      .eq("result", "applied")
      .maybeSingle();
    return !error && !!data;
  } catch {
    return false;
  }
}

export async function markOp(
  opId: string,
  userId: string,
  entityType: string,
  entityId: string,
  result: AppliedResult,
  reason?: string,
  classId?: string,
  payload?: unknown,
  kind?: string,
  hlc?: unknown,
  entity?: unknown,
): Promise<void> {
  if (!supabase) return;
  const base = {
    op_id: opId,
    user_id: userId,
    entity_type: entityType,
    entity_id: entityId,
    result,
    reason: reason ?? null,
    class_id: classId ?? null,
    applied_at: new Date().toISOString(),
  };
  try {
    // entity-level reconstruction: store op payload + kind + hlc + entity when table has columns
    const { error } = await supabase.from("applied_ops").upsert(
      { ...base, payload: payload ?? null, kind: kind ?? null, hlc: hlc ?? null, entity: entity ?? null },
      { onConflict: "op_id" },
    );
    if (!error) return;
    // fallback: table without optional columns
    await supabase.from("applied_ops").upsert(base, { onConflict: "op_id" });
  } catch {
    // durable store error; opId not marked applied (retryable)
  }
}

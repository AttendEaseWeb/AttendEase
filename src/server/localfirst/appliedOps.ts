import { supabase } from "../db/supabase";

// Durable applied opIds. In-memory fallback when Supabase/table unavailable.
const memoryApplied = new Set<string>();

export type AppliedResult = "applied" | "rejected" | "duplicate";

export async function hasAppliedOp(opId: string): Promise<boolean> {
  if (memoryApplied.has(opId)) return true;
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
): Promise<void> {
  if (result === "applied") memoryApplied.add(opId);
  if (!supabase) return;
  try {
    await supabase.from("applied_ops").upsert(
      {
        op_id: opId,
        user_id: userId,
        entity_type: entityType,
        entity_id: entityId,
        result,
        reason: reason ?? null,
        class_id: classId ?? null,
        applied_at: new Date().toISOString(),
      },
      { onConflict: "op_id" },
    );
  } catch {
    // durable store unavailable; memory fallback keeps in-process dedup
  }
}

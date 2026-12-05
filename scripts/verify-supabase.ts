// Step 1: verify service key loads + applied_ops read-back + excuse-photos upload/read-back.
// Never prints secrets. Run: node --env-file=.env ... scripts/verify-supabase.ts
import { supabase } from "../src/server/db/supabase";

function safe(label: string, ok: boolean, extra?: unknown) {
  console.log(label, ok, extra ?? "");
}

if (!supabase) {
  console.error("supabase client is null (no URL/key)");
  process.exit(1);
}

console.log("service key loaded:", !!process.env.SUPABASE_SERVICE_ROLE_KEY); // bool only
console.log("server key is not VITE_*:", !process.env.VITE_SUPABASE_SERVICE_ROLE_KEY);

// applied_ops through the app's own supabase client (not MCP)
const opId = `app-readback-test-${Date.now()}`;
const { error: insErr } = await supabase.from("applied_ops").upsert(
  { op_id: opId, user_id: "system", entity_type: "test", entity_id: "readback", result: "applied", class_id: null },
  { onConflict: "op_id" },
);
safe("applied_ops insert error", !insErr, insErr?.message ?? "");
const { data: row, error: selErr } = await supabase
  .from("applied_ops")
  .select("op_id,user_id,entity_type,entity_id,result,applied_at,class_id")
  .eq("op_id", opId)
  .maybeSingle();
safe("applied_ops read-back via app supabase", !!row && row.result === "applied", selErr?.message ?? row ?? "");
await supabase.from("applied_ops").delete().eq("op_id", opId);

// excuse-photos private bucket: test upload + read-back + delete using service key
const bucket = supabase.storage.from("excuse-photos");
const objectPath = `__verify__/test-${Date.now()}.png`;
// 1x1 transparent PNG
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
const { error: upErr } = await bucket.upload(objectPath, png, { contentType: "image/png", upsert: true });
safe("excuse-photos upload", !upErr, upErr?.message ?? objectPath);
const { data: dl, error: dlErr } = await bucket.download(objectPath);
safe("excuse-photos read-back", !!dl && (await dl.arrayBuffer()).byteLength > 0, dlErr?.message ?? "");
const { error: rmErr } = await bucket.remove([objectPath]);
safe("excuse-photos cleanup delete", !rmErr, rmErr?.message ?? objectPath);

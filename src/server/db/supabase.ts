/**
 * ------------------------------------------------------------------
 * DATABASE CONNECTION (SUPABASE)
 * ------------------------------------------------------------------
 * This file creates the secure bridge between our application and
 * the Supabase cloud database where all our user, class, and
 * attendance data is permanently stored.
 * ------------------------------------------------------------------
 */
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
// Server-only key. Never use a VITE_* (client-exposed) key on the server.
// Server-only key. No anon-key fallback on the server.
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

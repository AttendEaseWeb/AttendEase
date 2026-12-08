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

// Password sign-in must NOT use `supabase`: signing in attaches that user's
// session to the client, so every later query runs as them (RLS) instead of
// the service role, and admin writes silently fail with "permission denied".
const authKey =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  supabaseKey;

export const supabaseAuth =
  supabaseUrl && authKey
    ? createClient(supabaseUrl, authKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : null;

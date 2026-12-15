import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. Used ONLY for sending invitation e-mails through Supabase Auth.
 * Returns null when SUPABASE_SERVICE_ROLE_KEY is not configured (the panel then shows link/code to hand over).
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

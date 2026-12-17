import "server-only";
import { createClient } from "@supabase/supabase-js";
import { adminKey, serverSupabaseUrl } from "@/lib/env";

/**
 * Service-role client. Used ONLY for account management (lib/accounts.ts): confirmed accounts for invitations and for
 * workers added by an administrator, password reset by an administrator. Callers check permissions first.
 * Returns null when no admin key is configured (then the invitation falls back to a normal sign-up).
 */
export function createAdminClient() {
  const key = adminKey();
  const url = serverSupabaseUrl();
  if (!key || !url) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/** Looks up an open invitation by the link token (service role). */
export async function findInvitation(token: string) {
  const admin = createAdminClient();
  if (!admin || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const { data } = await admin.from("invitations").select("id, email, full_name, role, expires_at, accepted_at, revoked_at, organizations(name)")
    .eq("token_hash", hash).maybeSingle();
  if (!data || data.accepted_at || data.revoked_at || new Date(data.expires_at) < new Date()) return null;
  return { email: data.email as string | null, fullName: (data.full_name as string | null) ?? "", orgName: (data.organizations as unknown as { name: string } | null)?.name ?? "" };
}


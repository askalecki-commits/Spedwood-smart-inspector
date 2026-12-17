import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";

/** Finds an Auth user by e-mail (admin API, paged). Fine for plant-sized user counts. */
export async function findAuthUser(admin: SupabaseClient, email: string): Promise<User | null> {
  const wanted = email.toLowerCase();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    const u = data.users.find((x) => x.email?.toLowerCase() === wanted);
    if (u) return u;
    if (data.users.length < 200) return null;
  }
  return null;
}

export type EnsureResult = { userId: string; created: boolean; passwordSet: boolean };

/**
 * Creates a confirmed account (no confirmation e-mail is ever needed), or – for an account that exists but was never
 * used (e.g. created by an old e-mail invitation whose link did not work) – sets its password and confirms it.
 * An account that has already signed in keeps its password.
 */
export async function ensureAccount(admin: SupabaseClient, p: { email: string; password: string; fullName: string }): Promise<EnsureResult> {
  const existing = await findAuthUser(admin, p.email);
  if (!existing) {
    const { data, error } = await admin.auth.admin.createUser({
      email: p.email, password: p.password, email_confirm: true, user_metadata: { full_name: p.fullName },
    });
    if (error || !data.user) throw new Error(error?.message ?? "createUser failed");
    return { userId: data.user.id, created: true, passwordSet: true };
  }
  if (!existing.last_sign_in_at) {
    const { error } = await admin.auth.admin.updateUserById(existing.id, { password: p.password, email_confirm: true });
    if (error) throw new Error(error.message);
    await admin.from("profiles").update({ full_name: p.fullName }).eq("id", existing.id).eq("full_name", "");
    return { userId: existing.id, created: false, passwordSet: true };
  }
  return { userId: existing.id, created: false, passwordSet: false };
}

/** Adds (or re-activates) a membership with the service role. Callers check permissions first. */
export async function upsertMembership(admin: SupabaseClient, p: { orgId: string; userId: string; role: string; departmentId?: string | null }) {
  const { error } = await admin.from("memberships").upsert(
    { org_id: p.orgId, user_id: p.userId, role: p.role as never, department_id: p.departmentId ?? null, active: true, deactivated_at: null, deactivated_by: null },
    { onConflict: "org_id,user_id" },
  );
  if (error) throw new Error(error.message);
}

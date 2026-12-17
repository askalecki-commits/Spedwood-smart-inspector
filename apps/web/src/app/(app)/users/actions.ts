"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, optUuid, optStr } from "@/lib/actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/env";
import { ROLES } from "@/lib/types";
import { ensureAccount, upsertMembership } from "@/lib/accounts";
import { displayLogin, isValidLogin, toAuthEmail } from "@/lib/login";

export type InviteResult = { error?: string; link?: string; code?: string } | null;

export async function inviteUser(_prev: InviteResult, fd: FormData): Promise<InviteResult> {
  const { supabase, orgId } = await guard("users.manage");
  const p = z.object({
    email: z.preprocess((v) => (v === "" ? null : v), z.string().email().nullable()),
    full_name: z.string().trim().min(2).max(200),
    role: z.enum(ROLES),
    department_id: optUuid,
    valid_days: z.coerce.number().int().min(1).max(30),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues.map((i) => i.path.join(".") + ": " + i.message).join("; ") };
  const { data, error } = await supabase.rpc("create_invitation", {
    p_org: orgId, p_email: p.data.email ?? "", p_full_name: p.data.full_name, p_role: p.data.role,
    p_department: p.data.department_id ?? undefined, p_valid_days: p.data.valid_days,
  });
  if (error) return { error: error.message };
  const { token, code } = data as { token: string; code: string };
  // No e-mail is sent: the Supabase invitation e-mail needs a correct Site URL / redirect list in the Supabase project and
  // created a password-less account. The link (or code) is handed over in person / by SMS; the worker sets a password
  // on the invitation page and the account is created already confirmed.
  revalidatePath("/users");
  return { link: `${appUrl()}/invite/${token}`, code };
}

export type AddUserResult = { error?: string; login?: string; created?: boolean; passwordSet?: boolean } | null;

/** An administrator creates an account directly (login or e-mail + password) – no e-mail, no confirmation. */
export async function addUserManually(_prev: AddUserResult, fd: FormData): Promise<AddUserResult> {
  const { ctx, orgId } = await guard("users.manage");
  const p = z.object({
    full_name: z.string().trim().min(2).max(200),
    login: z.string().trim().min(3).max(200).refine(isValidLogin, "login"),
    password: z.string().min(10).max(72),
    role: z.enum(ROLES),
    department_id: optUuid,
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues.map((i) => i.path.join(".")).join(", ") };
  if (p.data.role === "super_admin" && ctx.org.role !== "super_admin") return { error: "super_admin" };
  const admin = createAdminClient();
  if (!admin) return { error: "no_admin_key" };
  const email = toAuthEmail(p.data.login);
  try {
    const r = await ensureAccount(admin, { email, password: p.data.password, fullName: p.data.full_name });
    await upsertMembership(admin, { orgId, userId: r.userId, role: p.data.role, departmentId: p.data.department_id });
    await admin.from("audit_log").insert({ org_id: orgId, actor_id: ctx.userId, action: "user_added_manually", table_name: "memberships",
      record_id: r.userId, new_data: { role: p.data.role, created: r.created } });
    revalidatePath("/users");
    return { login: displayLogin(email), created: r.created, passwordSet: r.passwordSet };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** An administrator sets a new password for a member that belongs only to this organization (e.g. forgotten password). */
export async function setMemberPassword(fd: FormData) {
  const back = "/users";
  const { ctx, orgId } = await guard("users.manage");
  const v = parse(z.object({ user_id: z.string().uuid(), password: z.string().min(10).max(72) }), fd, back);
  if (v.user_id === ctx.userId) fail(back, "own password: Ustawienia");
  const admin = createAdminClient();
  if (!admin) fail(back, "no_admin_key");
  const { data: ms } = await admin.from("memberships").select("org_id, role").eq("user_id", v.user_id);
  const here = (ms ?? []).find((m) => m.org_id === orgId);
  if (!here) fail(back, "not a member");
  if ((ms ?? []).some((m) => m.org_id !== orgId)) fail(back, "member of another organization");
  if (here.role === "super_admin" && ctx.org.role !== "super_admin") fail(back, "super_admin");
  const { error } = await admin.auth.admin.updateUserById(v.user_id, { password: v.password, email_confirm: true });
  if (error) fail(back, error.message);
  await admin.from("audit_log").insert({ org_id: orgId, actor_id: ctx.userId, action: "password_set_by_admin", table_name: "memberships", record_id: v.user_id, new_data: {} });
  ok(back);
}

export async function updateMember(fd: FormData) {
  const { supabase, orgId } = await guard("users.manage");
  const v = parse(z.object({
    user_id: z.string().uuid(), role: z.enum(ROLES), active: z.enum(["true", "false"]),
    employee_no: optStr, job_title: optStr, department_id: optUuid,
  }), fd, "/users");
  const { error } = await supabase.from("memberships").update({
    role: v.role, active: v.active === "true", employee_no: v.employee_no, job_title: v.job_title, department_id: v.department_id,
  }).eq("org_id", orgId).eq("user_id", v.user_id);
  if (error) fail("/users", error.message);
  revalidatePath("/users");
  ok("/users");
}

export async function revokeInvitation(fd: FormData) {
  const { supabase, orgId } = await guard("users.manage");
  const id = z.string().uuid().parse(fd.get("id"));
  const { error } = await supabase.from("invitations").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("org_id", orgId);
  if (error) fail("/users", error.message);
  revalidatePath("/users");
  ok("/users");
}

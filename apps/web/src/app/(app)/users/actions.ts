"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, optUuid, optStr } from "@/lib/actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/env";
import { ROLES } from "@/lib/types";

export type InviteResult = { error?: string; link?: string; code?: string; emailSent?: boolean } | null;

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
  const link = `${appUrl()}/invite/${token}`;
  let emailSent = false;
  const admin = createAdminClient();
  if (admin && p.data.email) {
    // Supabase Auth sends the e-mail through the SMTP configured for the project
    const { error: e } = await admin.auth.admin.inviteUserByEmail(p.data.email, {
      redirectTo: `${appUrl()}/auth/callback?next=${encodeURIComponent(`/invite/${token}`)}`,
      data: { full_name: p.data.full_name },
    });
    emailSent = !e;
  }
  revalidatePath("/users");
  return { link, code, emailSent };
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

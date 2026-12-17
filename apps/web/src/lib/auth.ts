import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDict, isLang, type Lang } from "@/lib/i18n";
import type { Permission, Role } from "@/lib/types";

export const ORG_COOKIE = "ssi_org";

export type Membership = { org_id: string; role: Role; org_name: string; is_demo: boolean };

export type SessionContext = {
  userId: string;
  email: string;
  fullName: string;
  lang: Lang;
  theme: "system" | "light" | "dark";
  memberships: Membership[];
  org: Membership;
  perms: Set<Permission>;
};

/** Reads the signed-in user, their memberships and permissions for the active organization. */
export const getContext = cache(async (): Promise<SessionContext | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: ms }] = await Promise.all([
    supabase.from("profiles").select("full_name, language, theme").eq("id", user.id).single(),
    supabase.from("memberships").select("org_id, role, organizations(name, is_demo)").eq("user_id", user.id).eq("active", true),
  ]);
  const memberships: Membership[] = (ms ?? []).map((m) => {
    const org = m.organizations as unknown as { name: string; is_demo: boolean } | null;
    return { org_id: m.org_id, role: m.role as Role, org_name: org?.name ?? "", is_demo: org?.is_demo ?? false };
  });
  if (memberships.length === 0) {
    return {
      userId: user.id, email: user.email ?? "", fullName: profile?.full_name ?? "",
      lang: isLang(profile?.language) ? profile.language : "pl", theme: (profile?.theme ?? "system") as SessionContext["theme"],
      memberships, org: null as unknown as Membership, perms: new Set(),
    };
  }
  const wanted = (await cookies()).get(ORG_COOKIE)?.value;
  // without a choice saved in the cookie prefer a real (non-demo) organization
  const org = memberships.find((m) => m.org_id === wanted) ?? memberships.find((m) => !m.is_demo) ?? memberships[0];
  const { data: rp } = await supabase.from("role_permissions").select("permission").eq("role", org.role);
  return {
    userId: user.id,
    email: user.email ?? "",
    fullName: profile?.full_name ?? "",
    lang: isLang(profile?.language) ? profile.language : "pl",
    theme: (profile?.theme ?? "system") as SessionContext["theme"],
    memberships,
    org,
    perms: new Set((rp ?? []).map((r) => r.permission as Permission)),
  };
});

/** For pages inside the app: requires login and an organization; optionally a permission. */
export async function requireContext(perm?: Permission): Promise<SessionContext> {
  const ctx = await getContext();
  if (!ctx) redirect("/login");
  if (!ctx.org) redirect("/join");
  if (perm && !ctx.perms.has(perm)) redirect("/forbidden");
  return ctx;
}

export async function t() {
  const ctx = await getContext();
  return getDict(ctx?.lang);
}

export function can(ctx: SessionContext, perm: Permission) {
  return ctx.perms.has(perm);
}

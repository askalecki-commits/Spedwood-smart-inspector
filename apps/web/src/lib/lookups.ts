import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function lookups(orgId: string) {
  const s = await createClient();
  const [deps, locs, assets, checklists, instructions, members, teams, shifts] = await Promise.all([
    s.from("departments").select("id, code, name").eq("org_id", orgId).eq("active", true).order("name"),
    s.from("locations").select("id, code, name").eq("org_id", orgId).eq("active", true).order("name"),
    s.from("assets").select("id, inventory_no, name").eq("org_id", orgId).eq("active", true).order("name"),
    s.from("checklist_templates").select("id, name").eq("org_id", orgId).eq("active", true).order("name"),
    s.from("instructions").select("id, doc_number, title").eq("org_id", orgId).order("doc_number"),
    s.from("memberships").select("user_id, role, profiles!memberships_user_id_fkey(full_name, email)").eq("org_id", orgId).eq("active", true),
    s.from("teams").select("id, name").eq("org_id", orgId).order("name"),
    s.from("shifts").select("id, name").eq("org_id", orgId).eq("active", true).order("start_time"),
  ]);
  return {
    departments: deps.data ?? [],
    locations: locs.data ?? [],
    assets: assets.data ?? [],
    checklists: checklists.data ?? [],
    instructions: instructions.data ?? [],
    members: (members.data ?? []).map((m) => {
      const p = m.profiles as unknown as { full_name: string; email: string } | null;
      return { id: m.user_id, role: m.role, name: p?.full_name || p?.email || m.user_id };
    }).sort((a, b) => a.name.localeCompare(b.name)),
    teams: teams.data ?? [],
    shifts: shifts.data ?? [],
  };
}
export type Lookups = Awaited<ReturnType<typeof lookups>>;

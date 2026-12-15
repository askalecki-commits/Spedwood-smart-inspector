"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, optStr, optUuid, optNum } from "@/lib/actions";

const back = (tab: string) => `/structure?tab=${tab}`;

export async function addDepartment(fd: FormData) {
  const { supabase, orgId } = await guard("structure.manage");
  const v = parse(z.object({ code: z.string().trim().min(1).max(20), name: z.string().trim().min(2).max(200) }), fd, back("departments"));
  const { error } = await supabase.from("departments").insert({ ...v, org_id: orgId });
  if (error) fail(back("departments"), error.message);
  revalidatePath("/structure"); ok(back("departments"));
}
export async function addLocation(fd: FormData) {
  const { supabase, orgId } = await guard("structure.manage");
  const v = parse(z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(2).max(200),
    kind: z.enum(["site", "building", "hall", "zone", "area", "warehouse", "outdoor", "office", "other"]), department_id: optUuid, parent_id: optUuid }), fd, back("locations"));
  const { error } = await supabase.from("locations").insert({ ...v, org_id: orgId });
  if (error) fail(back("locations"), error.message);
  revalidatePath("/structure"); ok(back("locations"));
}
export async function saveAsset(fd: FormData) {
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const b = id ? `/structure/assets/${id}` : back("assets");
  const { supabase, orgId } = await guard("structure.manage");
  const v = parse(z.object({
    inventory_no: z.string().trim().min(1).max(50), name: z.string().trim().min(2).max(200), asset_type: z.string().trim().min(1).max(50),
    manufacturer: optStr, model: optStr, serial_no: optStr, production_year: optNum, location_id: optUuid, department_id: optUuid, notes: optStr,
    status: z.enum(["in_service", "maintenance", "out_of_service", "decommissioned"]).default("in_service"),
    photo_paths: z.preprocess((v) => [v].flat().filter(Boolean), z.array(z.string().max(500)).max(20)),
  }), fd, b);
  if (v.photo_paths.some((p) => !p.startsWith(orgId + "/"))) fail(b, "invalid photo path");
  const { data, error } = id
    ? await supabase.from("assets").update(v).eq("id", id).eq("org_id", orgId).select("id").single()
    : await supabase.from("assets").insert({ ...v, org_id: orgId }).select("id").single();
  if (error) fail(b, error.message);
  revalidatePath("/structure"); ok(`/structure/assets/${data!.id}`);
}
export async function addShift(fd: FormData) {
  const { supabase, orgId } = await guard("walks.manage");
  const v = parse(z.object({ name: z.string().trim().min(1).max(100), start_time: z.string().regex(/^\d{2}:\d{2}$/), end_time: z.string().regex(/^\d{2}:\d{2}$/),
    days_of_week: z.preprocess((v) => [v].flat().filter(Boolean).map(Number), z.array(z.number().int().min(1).max(7)).min(1)),
    is_production: z.preprocess((v) => v === "on", z.boolean()) }), fd, back("shifts"));
  const { error } = await supabase.from("shifts").insert({ ...v, org_id: orgId });
  if (error) fail(back("shifts"), error.message);
  revalidatePath("/structure"); ok(back("shifts"));
}
export async function addTeam(fd: FormData) {
  const { supabase, orgId } = await guard("users.manage");
  const v = parse(z.object({ name: z.string().trim().min(1).max(100), department_id: optUuid, shift_id: optUuid }), fd, back("teams"));
  const { error } = await supabase.from("teams").insert({ ...v, org_id: orgId });
  if (error) fail(back("teams"), error.message);
  revalidatePath("/structure"); ok(back("teams"));
}
export async function setTeamMember(fd: FormData) {
  const { supabase, orgId } = await guard("users.manage");
  const v = parse(z.object({ team_id: z.string().uuid(), user_id: z.string().uuid(), op: z.enum(["add", "remove"]) }), fd, back("teams"));
  const { error } = v.op === "add"
    ? await supabase.from("team_members").insert({ team_id: v.team_id, user_id: v.user_id, org_id: orgId })
    : await supabase.from("team_members").delete().eq("team_id", v.team_id).eq("user_id", v.user_id);
  if (error) fail(back("teams"), error.message);
  revalidatePath("/structure"); ok(back("teams"));
}

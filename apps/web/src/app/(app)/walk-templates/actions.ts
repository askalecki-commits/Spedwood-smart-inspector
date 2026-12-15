"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, optStr, optNum, checkbox } from "@/lib/actions";

export async function createWalkType(fd: FormData) {
  const { supabase, orgId } = await guard("walks.manage");
  const v = parse(z.object({
    name: z.string().trim().min(2).max(120),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  }), fd, "/walk-templates");
  const code = v.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "custom";
  const { error } = await supabase.from("walk_types").insert({ org_id: orgId, name: v.name, color: v.color, code: `${code}_${Date.now().toString(36).slice(-4)}` });
  if (error) fail("/walk-templates", error.message);
  revalidatePath("/walk-templates");
  ok("/walk-templates");
}

export async function createWalkTemplate(fd: FormData) {
  const { supabase, orgId, ctx } = await guard("walks.manage");
  const v = parse(z.object({ name: z.string().trim().min(2).max(200), walk_type_id: z.string().uuid() }), fd, "/walk-templates");
  const { data, error } = await supabase.from("walk_templates").insert({ ...v, org_id: orgId, created_by: ctx.userId }).select("id").single();
  if (error) fail("/walk-templates", error.message);
  ok(`/walk-templates/${data!.id}`);
}

export async function saveWalkTemplate(fd: FormData) {
  const id = String(fd.get("id"));
  const back = `/walk-templates/${id}`;
  const { supabase, orgId } = await guard("walks.manage");
  const v = parse(z.object({
    name: z.string().trim().min(2).max(200), walk_type_id: z.string().uuid(), description: optStr,
    enforce_order: checkbox, active: checkbox, min_duration_seconds: optNum,
  }), fd, back);
  let points: { control_point_id: string; required: boolean }[];
  try {
    points = z.array(z.object({ control_point_id: z.string().uuid(), required: z.boolean() })).max(300).parse(JSON.parse(String(fd.get("points") || "[]")));
  } catch { fail(back, "invalid points"); }
  if (new Set(points.map((p) => p.control_point_id)).size !== points.length) fail(back, "duplicate point");
  const { error } = await supabase.from("walk_templates").update(v).eq("id", id).eq("org_id", orgId);
  if (error) fail(back, error.message);
  const { error: e2 } = await supabase.from("walk_template_points").delete().eq("template_id", id);
  if (e2) fail(back, e2.message);
  if (points.length) {
    const { error: e3 } = await supabase.from("walk_template_points").insert(points.map((p, i) => ({ ...p, position: i + 1, template_id: id, org_id: orgId })));
    if (e3) fail(back, e3.message);
  }
  // keep future planned walks consistent with the route
  await supabase.from("walks").update({ points_total: points.length }).eq("walk_template_id", id).eq("status", "planned");
  revalidatePath(back);
  ok(back);
}

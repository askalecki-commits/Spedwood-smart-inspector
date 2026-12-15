"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, parse, fail, ok, optStr, optUuid, checkbox, csv } from "@/lib/actions";

const schema = z.object({
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(2).max(200),
  description: optStr,
  location_id: optUuid, department_id: optUuid, asset_id: optUuid, instruction_id: optUuid,
  checklist_template_id: optUuid, responsible_user_id: optUuid,
  inspection_scope: csv,
  place_photo_path: optStr, reference_photo_path: optStr,
  frequency_note: optStr,
  expected_duration_seconds: z.coerce.number().int().min(5).max(86400),
  require_photo: checkbox, require_photo_on_nok: checkbox, require_comment_on_nok: checkbox, active: checkbox,
});

export async function saveControlPoint(fd: FormData) {
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const back = id ? `/control-points/${id}` : "/control-points/new";
  const { supabase, orgId, ctx } = await guard("control_points.manage");
  const v = parse(schema, fd, back);
  for (const p of [v.place_photo_path, v.reference_photo_path]) if (p && !p.startsWith(orgId + "/")) fail(back, "invalid photo path");
  if (id) {
    const { error } = await supabase.from("control_points").update(v).eq("id", id).eq("org_id", orgId);
    if (error) fail(back, error.message);
    revalidatePath("/control-points");
    ok(back);
  }
  const { data, error } = await supabase.from("control_points").insert({ ...v, org_id: orgId, created_by: ctx.userId }).select("id").single();
  if (error) fail(back, error.message);
  revalidatePath("/control-points");
  ok(`/control-points/${data!.id}`);
}

export async function nextCode(orgId: string) {
  const { supabase } = await guard();
  const { data } = await supabase.from("control_points").select("code").eq("org_id", orgId).like("code", "PK-%");
  const max = Math.max(0, ...(data ?? []).map((r) => parseInt(r.code.replace(/\D/g, ""), 10) || 0));
  return `PK-${String(max + 1).padStart(3, "0")}`;
}

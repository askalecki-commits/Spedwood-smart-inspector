"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, optStr, csv } from "@/lib/actions";
import { ITEM_TYPES } from "@/lib/types";

export async function createTemplate(fd: FormData) {
  const { supabase, orgId, ctx } = await guard("checklists.manage");
  const v = parse(z.object({ name: z.string().trim().min(2).max(200) }), fd, "/checklists");
  const { data, error } = await supabase.from("checklist_templates").insert({ org_id: orgId, name: v.name, created_by: ctx.userId }).select("id").single();
  if (error) fail("/checklists", error.message);
  ok(`/checklists/${data!.id}`);
}

const item = z.object({
  id: z.string().uuid().optional(),
  question: z.string().trim().min(2).max(500),
  help_text: z.string().max(1000).nullable().optional(),
  item_type: z.enum(ITEM_TYPES),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1).max(200)).max(50),
  unit: z.string().max(20).nullable().optional(),
  min_value: z.number().finite().nullable().optional(),
  max_value: z.number().finite().nullable().optional(),
  weight: z.number().min(0).max(100),
  condition: z.object({ item_id: z.string().uuid(), equals: z.union([z.string(), z.number(), z.boolean()]) }).nullable().optional(),
  in_random_pool: z.boolean(),
  photo_on_fail: z.boolean(),
}).refine((i) => !["single_choice", "multi_choice"].includes(i.item_type) || i.options.length >= 2, "choice needs ≥2 options")
  .refine((i) => i.min_value == null || i.max_value == null || i.min_value <= i.max_value, "min > max");

export async function saveTemplate(fd: FormData) {
  const id = String(fd.get("id"));
  const back = `/checklists/${id}`;
  const { supabase, orgId } = await guard("checklists.manage");
  const meta = parse(z.object({
    name: z.string().trim().min(2).max(200), description: optStr, standards: csv,
    random_pool_draw: z.coerce.number().int().min(0).max(20), active: z.preprocess((v) => v === "on", z.boolean()),
  }), fd, back);
  let items: z.infer<typeof item>[];
  try {
    items = z.array(item).max(200).parse(JSON.parse(String(fd.get("items") || "[]")));
  } catch (e) {
    fail(back, e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : "invalid items");
  }
  const { error: e1 } = await supabase.from("checklist_templates").update(meta).eq("id", id).eq("org_id", orgId);
  if (e1) fail(back, e1.message);
  const { data: existing } = await supabase.from("checklist_items").select("id").eq("template_id", id);
  const keep = new Set(items.filter((i) => i.id).map((i) => i.id));
  const toDelete = (existing ?? []).map((e) => e.id).filter((x) => !keep.has(x));
  if (toDelete.length) {
    const { error } = await supabase.from("checklist_items").delete().in("id", toDelete);
    if (error) fail(back, error.message);
  }
  for (const [pos, it] of items.entries()) {
    const row = { ...it, position: pos + 1, org_id: orgId, template_id: id, condition: it.condition ?? null };
    const { error } = it.id
      ? await supabase.from("checklist_items").update(row).eq("id", it.id).eq("template_id", id)
      : await supabase.from("checklist_items").insert(row);
    if (error) fail(back, error.message);
  }
  revalidatePath(back);
  ok(back);
}

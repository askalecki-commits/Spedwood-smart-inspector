"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guard, fail } from "@/lib/actions";
import { aiAvailable, aiDailyLimit, aiErrorText, aiModel, aiUsageToday, logAi } from "@/lib/ai";
import { draftChecklist, draftInstruction, translateInstruction, type AiLang } from "@/lib/ai-core";
import { contentSchema } from "@/lib/instruction";
import { getDict, isLang } from "@/lib/i18n";
import { fill } from "@/lib/field-rules";

const MAX_IMAGE_CHARS = 1_400_000; // ~1 MB per image after client-side downscaling (base64)

async function prepare(perm: "instructions.edit" | "checklists.manage", back: string) {
  const g = await guard(perm);
  const t = getDict(g.ctx.lang);
  if (!aiAvailable()) fail(back, t.ai.notConfigured);
  const used = await aiUsageToday(g.supabase, g.orgId);
  if (used >= aiDailyLimit()) fail(back, fill(t.ai.limit, { n: aiDailyLimit() }));
  return { ...g, t, model: aiModel()! };
}

/** Replaces the content of an open (draft/rejected) revision with an AI draft and marks it AI-assisted. */
export async function aiDraftInstruction(fd: FormData) {
  const id = z.string().uuid().parse(fd.get("id"));
  const back = `/instructions/${id}?edit=1`;
  const { supabase, orgId, ctx, t, model } = await prepare("instructions.edit", back);
  const notes = String(fd.get("notes") ?? "").trim().slice(0, 6000);
  const images = fd.getAll("images").map(String).filter((s) => s.startsWith("data:image/")).slice(0, 3);
  if (images.some((s) => s.length > MAX_IMAGE_CHARS)) fail(back, t.ai.tooBig);
  if (!notes && images.length === 0) fail(back, t.ai.notes);

  const { data: ins } = await supabase.from("instructions").select("id, title, category, workstation, language, assets(name, inventory_no)").eq("id", id).eq("org_id", orgId).maybeSingle();
  if (!ins) fail(back, "not found");
  const { data: rev } = await supabase.from("instruction_revisions").select("id, status").eq("instruction_id", id).in("status", ["draft", "rejected"])
    .order("revision_no", { ascending: false }).limit(1).maybeSingle();
  if (!rev) fail(back, t.instr.statuses.in_review);

  let result: Awaited<ReturnType<typeof draftInstruction>>;
  try {
    const asset = ins.assets as unknown as { name: string; inventory_no: string } | null;
    result = await draftInstruction(model, {
      title: ins.title, category: t.instr.categories[ins.category as keyof typeof t.instr.categories] ?? ins.category, workstation: ins.workstation,
      asset: asset ? `${asset.inventory_no} ${asset.name}` : null, language: (isLang(ins.language) ? ins.language : "pl") as AiLang, notes,
      images: images.map((s) => ({ mediaType: s.slice(5, s.indexOf(";")), data: s.slice(s.indexOf(",") + 1) })),
    });
  } catch (e) {
    await logAi(supabase, { org_id: orgId, user_id: ctx.userId, kind: "instruction_draft", entity_id: id, ok: false });
    fail(back, fill(t.ai.failed, { msg: aiErrorText(e) }));
  }
  const content = contentSchema.parse(result.content);
  const { error } = await supabase.from("instruction_revisions").update({ content, ai_generated: true, ai_provider: model }).eq("id", rev.id);
  await logAi(supabase, { org_id: orgId, user_id: ctx.userId, kind: "instruction_draft", entity_id: id, ok: !error, usage: result.usage });
  if (error) fail(back, error.message);
  revalidatePath(`/instructions/${id}`);
  redirect(`${back}&ok=ai`);
}

/** Creates a translated copy (new instruction, draft revision, AI-assisted) of the published or current revision. */
export async function aiTranslateInstruction(fd: FormData) {
  const id = z.string().uuid().parse(fd.get("id"));
  const back = `/instructions/${id}`;
  const target = String(fd.get("target"));
  const { supabase, orgId, ctx, t, model } = await prepare("instructions.edit", back);
  if (!isLang(target)) fail(back, "language");
  const { data: ins } = await supabase.from("instructions").select("*").eq("id", id).eq("org_id", orgId).maybeSingle();
  if (!ins) fail(back, "not found");
  if (ins.language === target) fail(back, "language");
  const revId = ins.published_revision_id;
  const { data: rev } = revId
    ? await supabase.from("instruction_revisions").select("content").eq("id", revId).single()
    : await supabase.from("instruction_revisions").select("content").eq("instruction_id", id).order("revision_no", { ascending: false }).limit(1).single();
  if (!rev) fail(back, "no content");
  const docNumber = `${ins.doc_number}-${target.toUpperCase()}`.slice(0, 50);
  const { count } = await supabase.from("instructions").select("id", { count: "exact", head: true }).eq("org_id", orgId).eq("doc_number", docNumber);
  if (count) fail(back, fill(t.ai.exists, { doc: docNumber }));

  let result: Awaited<ReturnType<typeof translateInstruction>>;
  try {
    result = await translateInstruction(model, contentSchema.parse(rev.content), target as AiLang, ins.title);
  } catch (e) {
    await logAi(supabase, { org_id: orgId, user_id: ctx.userId, kind: "instruction_translate", entity_id: id, ok: false });
    fail(back, fill(t.ai.failed, { msg: aiErrorText(e) }));
  }
  const { data: copy, error } = await supabase.from("instructions").insert({
    org_id: orgId, doc_number: docNumber, title: (result.title || ins.title).slice(0, 300), category: ins.category, department_id: ins.department_id,
    asset_id: ins.asset_id, location_id: ins.location_id, workstation: ins.workstation, responsible_user_id: ins.responsible_user_id,
    language: target, created_by: ctx.userId,
  }).select("id").single();
  if (error || !copy) fail(back, error?.message ?? "insert failed");
  const { error: e2 } = await supabase.rpc("create_instruction_revision", { p_instruction_id: copy.id, p_change_note: `AI: ${ins.doc_number} → ${target.toUpperCase()}` });
  if (e2) fail(back, e2.message);
  const { error: e3 } = await supabase.from("instruction_revisions").update({ content: contentSchema.parse(result.content), ai_generated: true, ai_provider: model })
    .eq("instruction_id", copy.id).eq("status", "draft");
  await logAi(supabase, { org_id: orgId, user_id: ctx.userId, kind: "instruction_translate", entity_id: copy.id, ok: !e3, usage: result.usage });
  if (e3) fail(back, e3.message);
  redirect(`/instructions/${copy.id}?edit=1&ok=ai`);
}

/** Appends AI-proposed questions to a checklist template and marks it AI-assisted. */
export async function aiDraftChecklist(fd: FormData) {
  const id = z.string().uuid().parse(fd.get("id"));
  const back = `/checklists/${id}`;
  const { supabase, orgId, ctx, t, model } = await prepare("checklists.manage", back);
  const description = String(fd.get("description") ?? "").trim().slice(0, 3000);
  const count = Math.min(20, Math.max(3, Number(fd.get("count")) || 8));
  if (description.length < 5) fail(back, t.ai.checklistPrompt);
  const { data: tpl } = await supabase.from("checklist_templates").select("id, name").eq("id", id).eq("org_id", orgId).maybeSingle();
  if (!tpl) fail(back, "not found");
  const { data: existing } = await supabase.from("checklist_items").select("question, position").eq("template_id", id).order("position");
  const { data: org } = await supabase.from("organizations").select("default_language").eq("id", orgId).single();
  const lang = (isLang(ctx.lang) ? ctx.lang : isLang(org?.default_language) ? org.default_language : "pl") as AiLang;

  let result: Awaited<ReturnType<typeof draftChecklist>>;
  try {
    result = await draftChecklist(model, { name: tpl.name, description, count, language: lang, existing: (existing ?? []).map((e) => e.question) });
  } catch (e) {
    await logAi(supabase, { org_id: orgId, user_id: ctx.userId, kind: "checklist_draft", entity_id: id, ok: false });
    fail(back, fill(t.ai.failed, { msg: aiErrorText(e) }));
  }
  const start = Math.max(0, ...(existing ?? []).map((e) => e.position)) + 1;
  const rows = result.items.map((it, k) => ({
    org_id: orgId, template_id: id, position: start + k, question: it.question.slice(0, 500), help_text: it.help_text?.slice(0, 1000) ?? null,
    item_type: it.item_type, required: true, options: it.options, unit: it.unit?.slice(0, 20) ?? null, min_value: it.min_value, max_value: it.max_value,
    photo_on_fail: it.photo_on_fail,
  }));
  const { error } = rows.length ? await supabase.from("checklist_items").insert(rows) : { error: null };
  if (!error) await supabase.from("checklist_templates").update({ ai_generated: true }).eq("id", id);
  await logAi(supabase, { org_id: orgId, user_id: ctx.userId, kind: "checklist_draft", entity_id: id, ok: !error, usage: result.usage });
  if (error) fail(back, error.message);
  revalidatePath(back);
  redirect(`${back}?ok=ai&n=${rows.length}`);
}


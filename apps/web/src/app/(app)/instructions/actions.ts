"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, optStr, optUuid } from "@/lib/actions";
import { INSTRUCTION_CATEGORIES } from "@/lib/types";
import { contentSchema, contentPaths } from "@/lib/instruction";

const meta = z.object({
  doc_number: z.string().trim().min(1).max(50), title: z.string().trim().min(3).max(300),
  category: z.enum(INSTRUCTION_CATEGORIES), department_id: optUuid, asset_id: optUuid, location_id: optUuid,
  workstation: optStr, responsible_user_id: optUuid, language: z.enum(["pl", "en", "uk", "de"]),
});

export async function createInstruction(fd: FormData) {
  const { supabase, orgId, ctx } = await guard("instructions.edit");
  const v = parse(meta, fd, "/instructions/new");
  const { data, error } = await supabase.from("instructions").insert({ ...v, org_id: orgId, created_by: ctx.userId }).select("id").single();
  if (error) fail("/instructions/new", error.message);
  const { error: e2 } = await supabase.rpc("create_instruction_revision", { p_instruction_id: data!.id, p_change_note: "Rev. 1" });
  if (e2) fail("/instructions/new", e2.message);
  ok(`/instructions/${data!.id}?edit=1`);
}

export async function saveInstruction(fd: FormData) {
  const id = z.string().uuid().parse(fd.get("id"));
  const back = `/instructions/${id}?edit=1`;
  const { supabase, orgId } = await guard("instructions.edit");
  const v = parse(meta, fd, back);
  const { error } = await supabase.from("instructions").update(v).eq("id", id).eq("org_id", orgId);
  if (error) fail(back, error.message);
  const revId = fd.get("revision_id");
  if (revId) {
    let content;
    try { content = contentSchema.parse(JSON.parse(String(fd.get("content")))); }
    catch (e) { fail(back, e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : "invalid content"); }
    if (contentPaths(content).some((p) => !p.startsWith(orgId + "/"))) fail(back, "invalid media path");
    const { error: e2 } = await supabase.from("instruction_revisions")
      .update({ content, change_note: String(fd.get("change_note") || "") || null })
      .eq("id", String(revId)).eq("instruction_id", id).in("status", ["draft", "rejected"]);
    if (e2) fail(back, e2.message);
  }
  revalidatePath(`/instructions/${id}`);
  ok(back);
}

async function rpc(name: "submit_instruction_revision" | "approve_instruction_revision" | "reject_instruction_revision" | "create_instruction_revision",
  perm: "instructions.edit" | "instructions.approve", args: Record<string, string>, back: string) {
  const { supabase } = await guard(perm);
  const { error } = await supabase.rpc(name as "submit_instruction_revision", args as never);
  if (error) fail(back, error.message);
  revalidatePath(back);
  ok(back);
}
export async function submitRevision(fd: FormData) {
  await rpc("submit_instruction_revision", "instructions.edit", { p_revision_id: String(fd.get("revision_id")) }, `/instructions/${fd.get("id")}`);
}
export async function approveRevision(fd: FormData) {
  await rpc("approve_instruction_revision", "instructions.approve", { p_revision_id: String(fd.get("revision_id")) }, `/instructions/${fd.get("id")}`);
}
export async function rejectRevision(fd: FormData) {
  await rpc("reject_instruction_revision", "instructions.approve", { p_revision_id: String(fd.get("revision_id")), p_reason: String(fd.get("reason") || "") }, `/instructions/${fd.get("id")}`);
}
export async function newRevision(fd: FormData) {
  await rpc("create_instruction_revision", "instructions.edit", { p_instruction_id: String(fd.get("id")), p_change_note: String(fd.get("change_note") || "") }, `/instructions/${fd.get("id")}?edit=1`);
}
export async function acknowledge(fd: FormData) {
  const { supabase, orgId, ctx } = await guard();
  const id = z.string().uuid().parse(fd.get("id"));
  const rev = z.string().uuid().parse(fd.get("revision_id"));
  const { error } = await supabase.from("instruction_acknowledgements").insert({ org_id: orgId, instruction_id: id, revision_id: rev, user_id: ctx.userId, device_id: "web" });
  if (error && !error.message.includes("duplicate")) fail(`/instructions/${id}`, error.message);
  revalidatePath(`/instructions/${id}`);
  ok(`/instructions/${id}`);
}

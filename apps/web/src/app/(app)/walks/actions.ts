"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, optStr } from "@/lib/actions";

export async function createAdhocWalk(fd: FormData) {
  const { supabase } = await guard("walks.manage");
  const v = parse(z.object({
    template_id: z.string().uuid(), assignee: z.string().uuid(),
    due_start: z.string().min(10), hours: z.coerce.number().min(0.25).max(72), note: optStr,
  }), fd, "/walks");
  const start = new Date(v.due_start);
  if (isNaN(start.getTime())) fail("/walks", "invalid date");
  const end = new Date(start.getTime() + v.hours * 3600000);
  const { data, error } = await supabase.rpc("create_adhoc_walk", {
    p_template_id: v.template_id, p_assignee: v.assignee, p_due_start: start.toISOString(), p_due_end: end.toISOString(), p_note: v.note ?? undefined,
  });
  if (error) fail("/walks", error.message);
  revalidatePath("/walks");
  ok(`/walks/${data}`);
}

export async function cancelWalk(fd: FormData) {
  const { supabase, orgId } = await guard("walks.manage");
  const id = z.string().uuid().parse(fd.get("id"));
  const { error } = await supabase.from("walks").update({ status: "cancelled" }).eq("id", id).eq("org_id", orgId).in("status", ["planned", "missed"]);
  if (error) fail(`/walks/${id}`, error.message);
  revalidatePath(`/walks/${id}`);
  ok(`/walks/${id}`);
}

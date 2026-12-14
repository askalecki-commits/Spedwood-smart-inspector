"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, optStr, optUuid, optNum } from "@/lib/actions";
import { ISSUE_PRIORITIES, ISSUE_STATUSES } from "@/lib/types";

export async function createIssue(fd: FormData) {
  const { supabase, orgId, ctx } = await guard();
  const v = parse(z.object({
    title: z.string().trim().min(3).max(300), description: optStr, priority: z.enum(ISSUE_PRIORITIES),
    location_id: optUuid, asset_id: optUuid, control_point_id: optUuid, assignee_id: optUuid,
    photos_before: z.preprocess((v) => [v].flat().filter(Boolean), z.array(z.string().max(500)).max(20)),
  }), fd, "/issues");
  if (v.photos_before.some((p) => !p.startsWith(orgId + "/"))) fail("/issues", "invalid photo path");
  const { data, error } = await supabase.from("issues").insert({ ...v, org_id: orgId, number: "", reporter_id: ctx.userId, source: "manual" }).select("id").single();
  if (error) fail("/issues", error.message);
  ok(`/issues/${data!.id}`);
}

export async function updateIssue(fd: FormData) {
  const id = z.string().uuid().parse(fd.get("id"));
  const back = `/issues/${id}`;
  const { supabase, orgId, ctx } = await guard();
  const manage = ctx.perms.has("issues.manage");
  const v = parse(z.object({
    status: z.enum(ISSUE_STATUSES), priority: z.enum(ISSUE_PRIORITIES).optional(), assignee_id: optUuid,
    due_at: z.preprocess((v) => (v === "" ? null : v), z.string().nullable().optional()),
    cost: optNum, root_cause: optStr, corrective_action: optStr, preventive_action: optStr, verification_note: optStr,
    why1: optStr, why2: optStr, why3: optStr, why4: optStr, why5: optStr,
    photos_after: z.preprocess((v) => [v].flat().filter(Boolean), z.array(z.string().max(500)).max(20)),
  }), fd, back);
  if (v.photos_after.some((p) => !p.startsWith(orgId + "/"))) fail(back, "invalid photo path");
  const five_why = [v.why1, v.why2, v.why3, v.why4, v.why5].map((x) => x ?? "");
  const base = { status: v.status, root_cause: v.root_cause, corrective_action: v.corrective_action, preventive_action: v.preventive_action,
    photos_after: v.photos_after, cost: v.cost, five_why };
  const patch = manage ? { ...base, verification_note: v.verification_note, priority: v.priority, assignee_id: v.assignee_id, due_at: v.due_at ? new Date(v.due_at).toISOString() : null } : base;
  if (!manage && !["open", "in_progress", "resolved"].includes(v.status)) fail(back, "not allowed");
  const { error } = await supabase.from("issues").update(patch).eq("id", id).eq("org_id", orgId);
  if (error) fail(back, error.message);
  revalidatePath(back);
  ok(back);
}

"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, optUuid } from "@/lib/actions";
import { RECURRENCES, ROLES } from "@/lib/types";

const time = z.preprocess((v) => (v === "" ? null : v), z.string().regex(/^\d{2}:\d{2}$/).nullable().optional());
const int = (min: number, max: number) => z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(min).max(max).nullable().optional());

export async function createSchedule(fd: FormData) {
  const { supabase, orgId, ctx } = await guard("walks.manage");
  const v = parse(z.object({
    name: z.string().trim().min(2).max(200),
    walk_template_id: z.string().uuid(),
    recurrence: z.enum(RECURRENCES),
    time_of_day: time, window_start: time, window_end: time,
    interval_hours: int(1, 24), day_of_month: int(1, 31),
    days_of_week: z.preprocess((v) => [v].flat().filter(Boolean).map(Number), z.array(z.number().int().min(1).max(7)).min(1)),
    shift_id: optUuid, offset_minutes: z.coerce.number().int().min(-720).max(720),
    due_window_minutes: z.coerce.number().int().min(5).max(10080), grace_minutes: z.coerce.number().int().min(0).max(10080),
    assignee_user_id: optUuid, assignee_team_id: optUuid, assignee_department_id: optUuid, assignee_shift_id: optUuid,
    assignee_role: z.preprocess((v) => (v === "" ? null : v), z.enum(ROLES).nullable().optional()),
    escalate_to_user_id: optUuid,
    valid_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), valid_to: z.preprocess((v) => (v === "" ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()),
  }), fd, "/schedules");
  if (v.recurrence === "ad_hoc") fail("/schedules", "ad hoc → /walks");
  if (!v.assignee_user_id && !v.assignee_team_id && !v.assignee_role && !v.assignee_department_id && !v.assignee_shift_id) fail("/schedules", "assignee required");
  const { error } = await supabase.from("walk_schedules").insert({ ...v, org_id: orgId, created_by: ctx.userId });
  if (error) fail("/schedules", error.message);
  await supabase.rpc("generate_walks_now", { p_org: orgId, p_hours: 48 });
  revalidatePath("/schedules");
  ok("/schedules");
}

export async function toggleSchedule(fd: FormData) {
  const { supabase, orgId } = await guard("walks.manage");
  const id = z.string().uuid().parse(fd.get("id"));
  const active = fd.get("active") === "true";
  const { error } = await supabase.from("walk_schedules").update({ active }).eq("id", id).eq("org_id", orgId);
  if (error) fail("/schedules", error.message);
  if (!active) {
    // cancel future, not yet started walks of a disabled schedule
    await supabase.from("walks").update({ status: "cancelled" }).eq("schedule_id", id).eq("status", "planned").gt("due_start", new Date().toISOString());
  }
  revalidatePath("/schedules");
  ok("/schedules");
}

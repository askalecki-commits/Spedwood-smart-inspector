"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok, parse, checkbox } from "@/lib/actions";

const back = "/settings";
const optInt = (min: number) => z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(min).nullable());

export async function saveOrganization(fd: FormData) {
  const { supabase, orgId } = await guard("org.manage");
  const v = parse(z.object({
    name: z.string().trim().min(2).max(200),
    timezone: z.string().trim().min(3).max(64).refine((tz) => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; } }, "invalid time zone"),
    default_language: z.enum(["pl", "en", "uk", "de"]),
    logo_path: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().max(500).nullable()),
  }), fd, back);
  if (v.logo_path && !v.logo_path.startsWith(orgId + "/")) fail(back, "invalid logo path");
  const { error } = await supabase.from("organizations").update(v).eq("id", orgId);
  if (error) fail(back, error.message);
  revalidatePath("/", "layout"); ok(back);
}

export async function saveOrgSettings(fd: FormData) {
  const { supabase, orgId } = await guard("settings.manage");
  const v = parse(z.object({
    min_walk_duration_ratio: z.preprocess((v) => Number(v) / 100, z.number().min(0).max(1)),
    min_point_seconds: z.coerce.number().int().min(0).max(3600),
    min_seconds_between_points: z.coerce.number().int().min(0).max(3600),
    location_check_enabled: checkbox,
    retention_months_media: optInt(1),
    retention_months_audit: optInt(12),
    upcoming_walk_notice_minutes: z.coerce.number().int().min(0).max(1440),
    issue_escalation_hours: z.coerce.number().int().min(1).max(8760),
  }), fd, back);
  const { error } = await supabase.from("org_settings").update(v).eq("org_id", orgId);
  if (error) fail(back, error.message);
  revalidatePath(back); ok(back);
}

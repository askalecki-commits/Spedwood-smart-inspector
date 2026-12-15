import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { SessionContext } from "@/lib/auth";
import { parsePeriod, type Report } from "@/lib/reports";

export type ReportQuery = { from?: string | null; to?: string | null; dept?: string | null };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Loads the report for the active organization; RLS and reports.view are enforced in report_summary(). */
export async function loadReport(ctx: SessionContext, q: ReportQuery) {
  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("name, timezone, logo_path").eq("id", ctx.org.org_id).single();
  const tz = org?.timezone || "Europe/Warsaw";
  const period = parsePeriod(q, tz);
  const dept = q.dept && UUID.test(q.dept) ? q.dept : null;
  const [{ data, error }, { data: departments }] = await Promise.all([
    supabase.rpc("report_summary", { p_org: ctx.org.org_id, p_from: period.start.toISOString(), p_to: period.end.toISOString(), ...(dept ? { p_department: dept } : {}) }),
    supabase.from("departments").select("id, name").eq("org_id", ctx.org.org_id).order("name"),
  ]);
  return {
    report: (data as unknown as Report | null) ?? null, error: error?.message ?? null, period, tz, dept,
    departments: departments ?? [], org: { name: org?.name ?? "", logo_path: org?.logo_path ?? null }, supabase,
  };
}

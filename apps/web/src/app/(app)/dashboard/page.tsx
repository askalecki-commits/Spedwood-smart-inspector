import Link from "next/link";
import { redirect } from "next/navigation";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Notice, PageHeader, Stat, Table, Td } from "@/components/ui";
import { fmtDateTime, minutesAgo } from "@/lib/format";
import { LiveRefresh } from "@/components/live-refresh";
import { TrendChart } from "./trend-chart";
import { GenerateButton } from "./generate-button";

type Summary = {
  planned: number; completed: number; incomplete: number; in_progress: number; not_started: number; overdue: number; missed: number;
  completion_pct: number | null; on_time_pct: number | null; avg_duration_min: number | null; nonconformities: number; critical: number;
  flagged_walks: number; open_issues: number; open_critical_issues: number; overdue_issues: number;
  active_walks: { id: string; title: string; performer: string | null; points_done: number; points_total: number; current_point: string | null;
    last_scan_at: string | null; last_synced_at: string | null; due_end: string }[];
  last_scan: { at: string; point: string; by: string; status: string } | null;
  by_user: { name: string; walks: number; completed: number; nok: number; avg_score: number | null }[];
  by_department: { name: string; walks: number; completed: number; nok: number }[];
  by_shift: { name: string; walks: number; completed: number; nok: number }[];
  trend_daily: { day: string; planned: number; completed: number; missed: number; nok: number }[];
  devices: { user: string; device_id: string; platform: string; last_sync_at: string | null; pending_items: number }[];
};

const PERIODS = { today: 1, "7": 7, "30": 30 } as const;

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const ctx = await requireContext();
  if (!can(ctx, "reports.view") && !can(ctx, "walks.view_all")) redirect(can(ctx, "walks.execute") ? "/inspect" : "/walks");
  const t = getDict(ctx.lang);
  const sp = await searchParams;
  const p = (sp.p && sp.p in PERIODS ? sp.p : "today") as keyof typeof PERIODS;
  const to = new Date(); to.setHours(24, 0, 0, 0);
  const from = new Date(to.getTime() - PERIODS[p] * 86400000);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dashboard_summary", { p_org: ctx.org.org_id, p_from: from.toISOString(), p_to: to.toISOString() });
  if (error) return <Notice tone="nok">{error.message}</Notice>;
  const s = data as unknown as Summary;
  const d = t.dashboard;

  return (
    <div className="space-y-6">
      <PageHeader title={d.title}
        actions={<>
          {(["today", "7", "30"] as const).map((k) => (
            <Link key={k} href={`/dashboard?p=${k}`} className={`rounded-lg border px-4 py-2 font-semibold ${p === k ? "border-brand bg-brand text-brand-contrast" : "border-border bg-surface"}`}>
              {k === "today" ? d.today : k === "7" ? d.last7 : d.last30}
            </Link>
          ))}
          {can(ctx, "walks.manage") && <GenerateButton orgId={ctx.org.org_id} label={d.generateNow} doneLabel={t.schedules.generated} />}
        </>}
        subtitle={<LiveRefresh orgId={ctx.org.org_id} label={d.live} />}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Stat label={d.planned} value={s.planned} />
        <Stat label={d.completed} value={s.completed} tone="ok" />
        <Stat label={d.inProgress} value={s.in_progress} tone="info" />
        <Stat label={d.notStarted} value={s.not_started} tone="warn" />
        <Stat label={d.overdue} value={s.overdue} tone={s.overdue ? "nok" : undefined} />
        <Stat label={d.missed} value={s.missed} tone={s.missed ? "nok" : undefined} />
        <Stat label={d.completionPct} value={s.completion_pct == null ? "—" : `${s.completion_pct}%`} />
        <Stat label={d.onTimePct} value={s.on_time_pct == null ? "—" : `${s.on_time_pct}%`} />
        <Stat label={d.avgDuration} value={s.avg_duration_min ?? "—"} />
        <Stat label={d.nonconformities} value={s.nonconformities} tone={s.nonconformities ? "warn" : undefined} />
        <Stat label={d.critical} value={s.critical} tone={s.critical ? "nok" : undefined} />
        <Stat label={d.openIssues} value={s.open_issues} hint={`${d.critical}: ${s.open_critical_issues}`} />
        <Stat label={d.overdueIssues} value={s.overdue_issues} tone={s.overdue_issues ? "nok" : undefined} />
        <Stat label={d.flagged} value={s.flagged_walks} tone={s.flagged_walks ? "warn" : undefined} />
        <Stat label={d.incomplete} value={s.incomplete} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={d.activeWalks}>
          {s.active_walks.length === 0 ? <p className="text-muted">{t.common.empty}</p> : (
            <Table head={[t.walk.title, t.walk.performer, t.walk.progress, d.currentPoint, d.lastSync]}>
              {s.active_walks.map((w) => (
                <tr key={w.id}>
                  <Td><Link className="font-semibold text-brand underline" href={`/walks/${w.id}`}>{w.title}</Link></Td>
                  <Td>{w.performer ?? "—"}</Td>
                  <Td>{w.points_done}/{w.points_total}</Td>
                  <Td>{w.current_point ?? "—"}<div className="text-xs text-muted">{fmtDateTime(w.last_scan_at, ctx.lang)}</div></Td>
                  <Td>{fmtDateTime(w.last_synced_at, ctx.lang)}{minutesAgo(w.last_synced_at) > 30 && <div><Badge tone="warn">offline?</Badge></div>}</Td>
                </tr>
              ))}
            </Table>
          )}
          {s.last_scan && (
            <p className="mt-3 text-sm"><span className="font-semibold">{d.lastScan}:</span> {s.last_scan.point} · {s.last_scan.by} · {fmtDateTime(s.last_scan.at, ctx.lang)} · {t.walk.results[s.last_scan.status as keyof typeof t.walk.results]}</p>
          )}
        </Card>
        <Card title={d.trend}>
          <TrendChart data={s.trend_daily} labels={{ completed: d.completed, missed: d.missed, planned: d.planned }} />
        </Card>
      </div>

      <Card title={d.devices}>
        {s.devices.length === 0 ? <p className="text-muted">{t.common.empty}</p> : (
          <Table head={[t.common.user, "ID", d.lastSync, d.pending]}>
            {s.devices.map((dv) => {
              const stale = minutesAgo(dv.last_sync_at) > 30;
              return (
                <tr key={dv.device_id + dv.user}>
                  <Td>{dv.user}</Td><Td className="font-mono text-xs">{dv.platform} · {dv.device_id.slice(0, 12)}</Td>
                  <Td>{fmtDateTime(dv.last_sync_at, ctx.lang)}{stale && <div className="text-xs text-warn">⚠ {d.offlineWarning}</div>}</Td>
                  <Td>{dv.pending_items}</Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-3">
        {([["byUser", s.by_user], ["byDepartment", s.by_department], ["byShift", s.by_shift]] as const).map(([k, rows]) => (
          <Card key={k} title={d[k]}>
            <Table head={[t.common.name, t.walk.list, d.completed, d.nonconformities]}>
              {rows.map((r) => <tr key={r.name}><Td>{r.name}</Td><Td>{r.walks}</Td><Td>{r.completed}</Td><Td>{r.nok}</Td></tr>)}
            </Table>
          </Card>
        ))}
      </div>
    </div>
  );
}

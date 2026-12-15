import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { loadReport } from "@/lib/reports-server";
import { MAX_ROWS, issueTable, pareto, pct, walkTable } from "@/lib/reports";
import { Button, Card, Field, Input, Notice, PageHeader, Select, Stat, Table, Td } from "@/components/ui";
import { ParetoChart, WeeklyChart } from "./charts";

const SCREEN_ROWS = 50;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; dept?: string }> }) {
  const ctx = await requireContext("reports.view");
  const t = getDict(ctx.lang);
  const d = t.reports;
  const sp = await searchParams;
  const { report: r, error, period, tz, dept, departments } = await loadReport(ctx, sp);
  const qs = new URLSearchParams({ from: period.from, to: period.to, ...(dept ? { dept } : {}) }).toString();
  const exp = (format: string, table?: string) => `/api/reports/export?${qs}&format=${format}${table ? `&table=${table}` : ""}`;

  const filters = (
    <form method="get" className="flex flex-wrap items-end gap-3">
      <Field label={d.from}><Input type="date" name="from" defaultValue={period.from} /></Field>
      <Field label={d.to}><Input type="date" name="to" defaultValue={period.to} /></Field>
      <Field label={d.department}>
        <Select name="dept" defaultValue={dept ?? ""}>
          <option value="">{d.allDepartments}</option>
          {departments.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </Select>
      </Field>
      <Button type="submit">{d.show}</Button>
    </form>
  );

  if (error || !r) {
    return (<><PageHeader title={d.title} /><Card>{filters}</Card><div className="mt-4"><Notice tone="nok">{error?.includes("period") ? d.tooLong : error}</Notice></div></>);
  }
  const points = pareto(r.pareto_points);
  const depts = pareto(r.pareto_departments);
  const weekly = r.weekly.map((w) => ({ week: w.week.slice(5), results: w.results, rate: pct(w.nok, w.results) }));
  const walks = walkTable(r, t, tz);
  const issues = issueTable(r, t, tz);
  const closedWalks = r.walks.total - r.walks.open;

  return (
    <>
      <PageHeader title={d.title} subtitle={`${d.period}: ${period.from} – ${period.to}`}
        actions={<div className="flex flex-wrap gap-2">
          <a className="rounded-lg bg-brand px-4 py-2 font-semibold text-brand-contrast" href={exp("pdf")}>PDF</a>
          <a className="rounded-lg border border-border px-4 py-2 font-semibold" href={exp("xlsx")}>Excel</a>
          <a className="rounded-lg border border-border px-4 py-2 font-semibold" href={exp("csv", "walks")}>CSV · {d.walks}</a>
          <a className="rounded-lg border border-border px-4 py-2 font-semibold" href={exp("csv", "issues")}>CSV · {d.issues}</a>
        </div>} />
      <Card className="mb-4">{filters}</Card>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Stat label={d.walks} value={r.walks.total} />
        <Stat label={d.completionRate} value={pct(r.walks.completed, closedWalks) === null ? "—" : `${pct(r.walks.completed, closedWalks)}%`} tone="ok"
          hint={`${r.walks.completed} / ${closedWalks}`} />
        <Stat label={d.missed} value={r.walks.missed} tone={r.walks.missed ? "nok" : undefined} />
        <Stat label={d.nok} value={r.results.nok} tone={r.results.nok ? "nok" : undefined} hint={`${d.nokRate}: ${pct(r.results.nok, r.results.total) ?? "—"}%`} />
        <Stat label={d.stillOpen} value={r.issues.still_open} hint={`${d.overdue}: ${r.issues.overdue}`} tone={r.issues.overdue ? "warn" : undefined} />
        <Stat label={d.avgClose} value={r.issues.avg_close_hours ?? "—"} />
      </div>

      {r.walks.total === 0 && r.results.total === 0 && r.issues.opened === 0 ? <Notice>{d.noData}</Notice> : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title={d.paretoPoints}>
            {points.length === 0 ? <p className="text-muted">—</p> : <>
              <ParetoChart data={points.map((p) => ({ label: `${p.code} ${p.name}`.slice(0, 28), nok: p.nok }))} label={d.nok} />
              <Table head={[d.point, d.count, d.cumulative]}>
                {points.map((p) => <tr key={p.code}><Td>{p.code} · {p.name}</Td><Td>{p.nok}</Td><Td>{p.cum}%</Td></tr>)}
              </Table>
            </>}
          </Card>
          <Card title={d.paretoDepts}>
            {depts.length === 0 ? <p className="text-muted">—</p> : <>
              <ParetoChart data={depts.map((p) => ({ label: p.name.slice(0, 28), nok: p.nok }))} label={d.nok} />
              <Table head={[d.department, d.count, d.cumulative]}>
                {depts.map((p) => <tr key={p.name}><Td>{p.name}</Td><Td>{p.nok}</Td><Td>{p.cum}%</Td></tr>)}
              </Table>
            </>}
          </Card>
          <Card title={`${d.weekly}: ${d.nokRate}`}>
            {weekly.length === 0 ? <p className="text-muted">—</p> : <>
              <WeeklyChart data={weekly} label={d.nokRate} checksLabel={d.checks} />
              <Table head={[d.week, d.checks, d.nok, d.nokRate]}>
                {r.weekly.map((w) => <tr key={w.week}><Td>{w.week}</Td><Td>{w.results}</Td><Td>{w.nok}</Td><Td>{pct(w.nok, w.results) ?? "—"}%</Td></tr>)}
              </Table>
            </>}
          </Card>
          <Card title={d.issues}>
            <Table head={[d.opened, d.closed, d.stillOpen, d.overdue, d.repeat]}>
              <tr><Td>{r.issues.opened}</Td><Td>{r.issues.closed}</Td><Td>{r.issues.still_open}</Td><Td>{r.issues.overdue}</Td><Td>{r.issues.repeat}</Td></tr>
            </Table>
            <Table head={[t.issues.priority, d.count]}>
              {(["critical", "high", "medium", "low"] as const).map((p) => <tr key={p}><Td>{t.issues.priorities[p]}</Td><Td>{r.issues.by_priority[p] ?? 0}</Td></tr>)}
            </Table>
          </Card>
        </div>
      )}

      <Card title={`${d.walkList} (${r.walk_list.length})`} className="mt-4">
        {r.walk_list.length >= MAX_ROWS && <Notice tone="warn">{d.truncated}</Notice>}
        <Table head={walks.head} empty={walks.rows.length === 0}>
          {walks.rows.slice(0, SCREEN_ROWS).map((row, i) => <tr key={i}>{row.map((c, k) => <Td key={k}>{c}</Td>)}</tr>)}
        </Table>
        {walks.rows.length > SCREEN_ROWS && <p className="mt-2 text-sm text-muted">{d.screenLimit}</p>}
      </Card>
      <Card title={`${d.issueList} (${r.issue_list.length})`} className="mt-4">
        <Table head={issues.head} empty={issues.rows.length === 0}>
          {issues.rows.slice(0, SCREEN_ROWS).map((row, i) => <tr key={i}>{row.map((c, k) => <Td key={k}>{c}</Td>)}</tr>)}
        </Table>
        {issues.rows.length > SCREEN_ROWS && <p className="mt-2 text-sm text-muted">{d.screenLimit}</p>}
      </Card>
    </>
  );
}

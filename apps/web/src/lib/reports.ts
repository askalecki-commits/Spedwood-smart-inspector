import type { Dict } from "@/lib/i18n";

export type Report = {
  walks: { total: number; completed: number; incomplete: number; missed: number; open: number; flagged: number };
  results: { total: number; ok: number; nok: number; critical: number; na: number };
  issues: { opened: number; closed: number; still_open: number; overdue: number; repeat: number; avg_close_hours: number | null; by_priority: Record<string, number> };
  pareto_points: { code: string; name: string; nok: number }[];
  pareto_departments: { name: string; nok: number }[];
  weekly: { week: string; results: number; nok: number }[];
  walk_list: { title: string; status: string; due_start: string; completed_at: string | null; points_done: number; points_total: number; nok_count: number; flags: number; performer: string | null }[];
  issue_list: { number: string; title: string; priority: string; status: string; created_at: string; due_at: string | null; resolved_at: string | null; is_repeat: boolean; point: string | null; assignee: string | null }[];
};

export const MAX_ROWS = 2000;
const DAY = 86400000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Offset of a time zone from UTC at a given instant, in ms (e.g. +3600000 for CET). */
function tzOffset(at: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
    .formatToParts(new Date(at)).reduce<Record<string, number>>((a, p) => (p.type !== "literal" ? { ...a, [p.type]: Number(p.value) } : a), {});
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - at;
}

/** Local midnight of a YYYY-MM-DD date in the given zone, as a UTC instant. */
export function zonedMidnight(date: string, tz: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  return new Date(guess - tzOffset(guess - tzOffset(guess, tz), tz));
}

function ymd(at: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** Period from query params (inclusive dates), default last 30 days, both in the organization's time zone. */
export function parsePeriod(sp: { from?: string | null; to?: string | null }, tz: string, now = new Date()) {
  const today = ymd(now, tz);
  const to = sp.to && DATE_RE.test(sp.to) ? sp.to : today;
  const defFrom = ymd(new Date(zonedMidnight(to, tz).getTime() - 29 * DAY + 12 * 3600000), tz);
  const from = sp.from && DATE_RE.test(sp.from) && sp.from <= to ? sp.from : defFrom;
  const start = zonedMidnight(from, tz);
  const endDay = new Date(zonedMidnight(to, tz).getTime() + 36 * 3600000); // safely inside the next day
  const end = zonedMidnight(ymd(endDay, tz), tz);
  return { from, to, start, end };
}

export function pct(part: number, total: number): number | null {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : null;
}

/** Pareto rows with cumulative share (%), sorted descending. */
export function pareto<T extends { nok: number }>(rows: T[]): (T & { cum: number })[] {
  const sorted = [...rows].sort((a, b) => b.nok - a.nok);
  const total = sorted.reduce((s, r) => s + r.nok, 0);
  let run = 0;
  return sorted.map((r) => { run += r.nok; return { ...r, cum: total ? Math.round((run / total) * 1000) / 10 : 0 }; });
}

/** RFC 4180 CSV with a BOM so Excel opens Polish characters correctly; `;` separator for PL/DE locales. */
export function toCsv(rows: (string | number | boolean | null | undefined)[][], sep = ";"): string {
  const esc = (v: string | number | boolean | null | undefined) => {
    if (v === null || v === undefined) return "";
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formulas (CSV injection)
    return /[";\n\r,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + rows.map((r) => r.map(esc).join(sep)).join("\r\n") + "\r\n";
}

export function fmtTs(v: string | null | undefined, tz: string): string {
  if (!v) return "";
  return new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(v));
}

export function walkTable(r: Report, t: Dict, tz: string) {
  const head = [t.walk.title, t.common.status, t.walk.due, t.walk.completedAt, t.walk.points, t.reports.nok, t.walk.flags, t.reports.performer];
  const rows = r.walk_list.map((w) => [w.title, t.walk.statuses[w.status as keyof typeof t.walk.statuses] ?? w.status, fmtTs(w.due_start, tz), fmtTs(w.completed_at, tz),
    `${w.points_done}/${w.points_total}`, w.nok_count, w.flags, w.performer ?? ""]);
  return { head, rows };
}

export function issueTable(r: Report, t: Dict, tz: string) {
  const head = [t.issues.number, t.common.name, t.issues.priority, t.common.status, t.reports.point, t.issues.assignee, t.common.created, t.issues.dueAt, t.reports.closed, t.issues.repeat];
  const rows = r.issue_list.map((i) => [i.number, i.title, t.issues.priorities[i.priority as keyof typeof t.issues.priorities] ?? i.priority,
    t.issues.statuses[i.status as keyof typeof t.issues.statuses] ?? i.status, i.point ?? "", i.assignee ?? "", fmtTs(i.created_at, tz), fmtTs(i.due_at, tz),
    fmtTs(i.resolved_at, tz), i.is_repeat ? "✓" : ""]);
  return { head, rows };
}

export function summaryRows(r: Report, t: Dict): [string, string | number][] {
  const d = t.reports;
  return [
    [d.walks, r.walks.total], [d.completed, r.walks.completed], [d.incomplete, r.walks.incomplete], [d.missed, r.walks.missed], [d.open, r.walks.open],
    [`${d.completionRate} (%)`, pct(r.walks.completed, r.walks.total - r.walks.open) ?? "—"], [d.flagged, r.walks.flagged],
    [d.checks, r.results.total], [d.nok, r.results.nok], [`${d.nokRate} (%)`, pct(r.results.nok, r.results.total) ?? "—"], [d.critical, r.results.critical],
    [d.opened, r.issues.opened], [d.closed, r.issues.closed], [d.stillOpen, r.issues.still_open], [d.overdue, r.issues.overdue], [d.repeat, r.issues.repeat],
    [d.avgClose, r.issues.avg_close_hours ?? "—"],
  ];
}

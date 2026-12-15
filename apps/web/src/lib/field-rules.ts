/**
 * Field (phone browser) inspection rules. Same logic and reason codes as public.sync_walk and
 * apps/mobile/lib/domain/*.dart – keep the three in sync. The server re-validates everything.
 */

export type Item = {
  id: string; question: string; item_type: string; required: boolean; in_random_pool: boolean;
  help_text: string | null; unit: string | null; options: string[]; min_value: number | null; max_value: number | null;
  weight: number | null; condition: { item_id?: string; equals?: unknown } | null; photo_on_fail: boolean;
};
export type ControlPoint = {
  id: string; code: string; name: string; location: string | null; department: string | null; description: string | null;
  inspection_scope: string[] | null; checklist: Item[]; qr_tokens: string[];
  require_photo: boolean; require_photo_on_nok: boolean; require_comment_on_nok: boolean;
  expected_duration_seconds: number | null; instruction_id: string | null;
};
export type Walk = {
  id: string; title: string; status: string; due_start: string; due_end: string; enforce_order: boolean;
  walk_type: string | null; walk_type_color: string | null; note: string | null;
  points: { control_point_id: string; position: number; required: boolean }[];
  random_items: Record<string, string[]> | null;
  done: { control_point_id: string; status: string }[];
};
export type Bundle = { org_id: string; server_time: string; walks: Walk[]; control_points: ControlPoint[] };

export type Status = "ok" | "nok" | "na" | "needs_repair" | "critical" | "skipped";
export const PROBLEM: Status[] = ["nok", "needs_repair", "critical"];

export type Result = {
  client_uuid: string; walk_id: string; control_point_id: string; status: Status;
  qr_token: string | null; scan_method: "camera" | null;
  scanned_at: string | null; started_at: string | null; finished_at: string | null;
  comment: string | null; na_reason: string | null; skip_reason: string | null;
  answers: Record<string, unknown>;
  /** photos not yet uploaded (kept in IndexedDB) */
  photo_count: number;
};

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

/** Extracts the opaque token from a scanned payload (`<APP_URL>/q/<token>` or raw token). */
export function tokenFromPayload(raw: string): string | null {
  const s = raw.trim();
  if (TOKEN.test(s)) return s;
  let u: URL;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const seg = u.pathname.split("/").filter(Boolean);
  const i = seg.lastIndexOf("q");
  if (i < 0 || i + 1 >= seg.length) return null;
  return TOKEN.test(seg[i + 1]) ? seg[i + 1] : null;
}

export function itemsFor(cp: ControlPoint, walk: Walk): Item[] {
  const drawn = walk.random_items?.[cp.id] ?? [];
  return [...cp.checklist.filter((i) => !i.in_random_pool), ...cp.checklist.filter((i) => i.in_random_pool && drawn.includes(i.id))];
}

export function isEmpty(v: unknown) {
  return v == null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);
}

export function answerPassed(item: Item, value: unknown): boolean | null {
  if (value == null) return null;
  const num = () => (typeof value === "number" ? value : Number(String(value).replace(",", ".")));
  switch (item.item_type) {
    case "yes_no": return value === true || value === "yes";
    case "ok_nok": return value === "ok";
    case "number": case "temperature": case "pressure": case "dimension": {
      const v = num();
      if (!Number.isFinite(v)) return false;
      return (item.min_value == null || v >= item.min_value) && (item.max_value == null || v <= item.max_value);
    }
    case "rating": {
      const v = num();
      if (!Number.isFinite(v)) return false;
      return item.min_value == null || v >= item.min_value;
    }
    default: return null;
  }
}

export function isVisible(item: Item, answers: Record<string, unknown>) {
  if (!item.condition?.item_id) return true;
  return JSON.stringify(answers[item.condition.item_id]) === JSON.stringify(item.condition.equals);
}

export function evaluate(items: Item[], answers: Record<string, unknown>) {
  let total = 0, got = 0, failed = 0;
  const missing: string[] = [];
  const failedItems: Item[] = [];
  for (const it of items) {
    if (!isVisible(it, answers)) continue;
    const v = answers[it.id];
    if (isEmpty(v)) { if (it.required) missing.push(it.id); continue; }
    const p = answerPassed(it, v);
    if (p == null) continue;
    const w = it.weight ?? 1;
    total += w;
    if (p) got += w; else { failed++; failedItems.push(it); }
  }
  return { score: total > 0 ? Math.round((got * 1000) / total) / 10 : null, failed, missing, failedItems };
}

export type ScanCheck = { check: "ok" | "unknown" | "not_in_walk" | "already_done" | "wrong_order"; cp?: ControlPoint; next?: ControlPoint };

export function matchScan(token: string, walk: Walk, cps: Record<string, ControlPoint>, done: Set<string>): ScanCheck {
  const cp = Object.values(cps).find((c) => c.qr_tokens.includes(token));
  if (!cp) return { check: "unknown" };
  if (!walk.points.some((p) => p.control_point_id === cp.id)) return { check: "not_in_walk", cp };
  if (done.has(cp.id)) return { check: "already_done", cp };
  if (walk.enforce_order) {
    const next = [...walk.points].sort((a, b) => a.position - b.position).find((p) => !done.has(p.control_point_id));
    if (next && next.control_point_id !== cp.id) return { check: "wrong_order", cp, next: cps[next.control_point_id] };
  }
  return { check: "ok", cp };
}

/** Returns a sync_walk reason code, or null when the result is valid. */
export function validate(r: Result, cp: ControlPoint, items: Item[]): string | null {
  if (r.status === "skipped") return (r.skip_reason ?? "").trim() ? null : "skip_reason_required";
  if (!r.qr_token || !cp.qr_tokens.includes(r.qr_token)) return "qr_mismatch";
  if (!r.scanned_at || !r.finished_at) return "timestamps_required";
  if (r.finished_at < r.scanned_at) return "invalid_timestamps";
  if (r.status === "na" && !(r.na_reason ?? "").trim()) return "na_reason_required";
  if (PROBLEM.includes(r.status)) {
    if (cp.require_comment_on_nok && !(r.comment ?? "").trim()) return "comment_required";
    if (cp.require_photo_on_nok && r.photo_count === 0) return "photo_required";
  }
  if (cp.require_photo && r.status !== "na" && r.photo_count === 0) return "photo_required";
  if (r.status !== "na") {
    const ev = evaluate(items, r.answers);
    if (ev.missing.length) return "required_answers_missing";
    if (r.status === "ok" && ev.failed > 0) return "ok_with_failed_answers";
    if (ev.failedItems.some((i) => i.photo_on_fail) && r.photo_count === 0) return "photo_required";
  }
  return null;
}

export function fill(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

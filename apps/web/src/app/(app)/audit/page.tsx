import Link from "next/link";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { Card, PageHeader, Select, Button, Table, Td } from "@/components/ui";

const PAGE = 100;

/** Read-only audit trail (RLS: audit.view). Rows are written only by database triggers and security-definer RPCs. */
export default async function Audit({ searchParams }: { searchParams: Promise<{ table?: string; page?: string }> }) {
  const ctx = await requireContext("audit.view");
  const t = getDict(ctx.lang);
  const sp = await searchParams;
  const page = Math.max(0, Number(sp.page ?? 0) || 0);
  const supabase = await createClient();
  let q = supabase.from("audit_log").select("id, actor_id, action, table_name, record_id, old_data, new_data, created_at")
    .eq("org_id", ctx.org.org_id).order("created_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
  if (sp.table) q = q.eq("table_name", sp.table);
  const { data } = await q;
  const actorIds = [...new Set((data ?? []).map((r) => r.actor_id).filter((x): x is string => !!x))];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", actorIds) : { data: [] };
  const name = Object.fromEntries((actors ?? []).map((a) => [a.id, a.full_name || a.email]));
  const tables = ["walks", "walk_point_results", "issues", "control_points", "qr_codes", "instructions", "instruction_revisions",
    "memberships", "invitations", "checklist_templates", "checklist_items", "walk_templates", "walk_schedules", "assets", "org_settings", "organizations"];
  const qs = (p: number) => `/audit?${new URLSearchParams({ ...(sp.table ? { table: sp.table } : {}), page: String(p) })}`;

  return (
    <>
      <PageHeader title={t.audit.title} />
      <Card className="mb-4">
        <form className="flex flex-wrap gap-2">
          <Select name="table" defaultValue={sp.table ?? ""} className="max-w-xs">
            <option value="">{t.audit.all}</option>{tables.map((x) => <option key={x} value={x}>{x}</option>)}
          </Select>
          <Button type="submit">{t.common.filter}</Button>
        </form>
      </Card>
      <Table head={[t.common.date, t.audit.actor, t.audit.action, t.audit.table, t.audit.changes]} empty={!data?.length}>
        {(data ?? []).map((r) => (
          <tr key={r.id}>
            <Td className="whitespace-nowrap">{fmtDateTime(r.created_at, ctx.lang)}</Td>
            <Td>{r.actor_id ? name[r.actor_id] ?? r.actor_id.slice(0, 8) : "system"}</Td>
            <Td className="font-mono">{r.action}</Td>
            <Td className="font-mono">{r.table_name}<div className="text-xs text-muted">{r.record_id?.slice(0, 8)}</div></Td>
            <Td><Diff oldData={r.old_data as Record<string, unknown> | null} newData={r.new_data as Record<string, unknown> | null} /></Td>
          </tr>
        ))}
      </Table>
      <div className="mt-4 flex gap-2">
        {page > 0 && <Link className="rounded-lg border border-border px-4 py-2 font-semibold" href={qs(page - 1)}>←</Link>}
        {(data?.length ?? 0) === PAGE && <Link className="rounded-lg border border-border px-4 py-2 font-semibold" href={qs(page + 1)}>→</Link>}
      </div>
    </>
  );
}

const SKIP = new Set(["updated_at", "created_at", "id", "org_id"]);
function Diff({ oldData, newData }: { oldData: Record<string, unknown> | null; newData: Record<string, unknown> | null }) {
  const keys = [...new Set([...Object.keys(oldData ?? {}), ...Object.keys(newData ?? {})])].filter((k) => !SKIP.has(k));
  const changed = oldData && newData ? keys.filter((k) => JSON.stringify(oldData[k]) !== JSON.stringify(newData[k])) : keys;
  const show = (v: unknown) => { const s = typeof v === "string" ? v : JSON.stringify(v); return s && s.length > 80 ? s.slice(0, 80) + "…" : s ?? "∅"; };
  return (
    <ul className="max-w-xl space-y-0.5 text-xs">
      {changed.slice(0, 12).map((k) => (
        <li key={k} className="break-all"><span className="font-semibold">{k}</span>: {oldData && newData ? <>{show(oldData[k])} → {show(newData[k])}</> : show((newData ?? oldData)?.[k])}</li>
      ))}
      {changed.length > 12 && <li className="text-muted">+{changed.length - 12}</li>}
    </ul>
  );
}

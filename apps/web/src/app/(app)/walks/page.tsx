import Link from "next/link";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { lookups } from "@/lib/lookups";
import { Badge, Button, Card, Field, Input, PageHeader, Select, Table, Td } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { fmtDateTime } from "@/lib/format";
import { walkTone } from "@/lib/status";
import { WALK_STATUSES } from "@/lib/types";
import { createAdhocWalk } from "./actions";

export default async function Walks({ searchParams }: { searchParams: Promise<{ status?: string; day?: string; error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const sp = await searchParams;
  const day = sp.day && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : new Date().toISOString().slice(0, 10);
  const from = new Date(`${day}T00:00:00`); const to = new Date(from.getTime() + 86400000);
  const supabase = await createClient();
  let q = supabase.from("walks")
    .select("id, title, status, due_start, due_end, points_done, points_total, nok_count, critical_count, flags, is_adhoc, last_synced_at, performer:profiles!walks_performed_by_fkey(full_name), assignee:profiles!walks_assigned_user_id_fkey(full_name), assigned_role")
    .eq("org_id", ctx.org.org_id).gte("due_start", from.toISOString()).lt("due_start", to.toISOString()).order("due_start");
  if (sp.status && (WALK_STATUSES as readonly string[]).includes(sp.status)) q = q.eq("status", sp.status as "planned");
  const [{ data: walks }, lk, { data: tpls }] = await Promise.all([q, can(ctx, "walks.manage") ? lookups(ctx.org.org_id) : null,
    supabase.from("walk_templates").select("id, name").eq("org_id", ctx.org.org_id).eq("active", true).order("name")]);
  return (
    <>
      <PageHeader title={t.walk.list} />
      <div className="mb-4"><FormMessage sp={sp} okText={t.common.saved} /></div>
      <form className="mb-4 flex flex-wrap gap-2">
        <Input type="date" name="day" defaultValue={day} className="max-w-48" />
        <Select name="status" defaultValue={sp.status ?? ""} className="max-w-56">
          <option value="">{t.common.status}: {t.common.all}</option>
          {WALK_STATUSES.map((s) => <option key={s} value={s}>{t.walk.statuses[s]}</option>)}
        </Select>
        <Button variant="secondary" type="submit">{t.common.filter}</Button>
      </form>
      <Table head={[t.walk.due, t.walk.title, t.walk.assignee, t.walk.performer, t.walk.progress, t.dashboard.nonconformities, t.common.status]}>
        {(walks ?? []).map((w) => (
          <tr key={w.id}>
            <Td className="whitespace-nowrap">{fmtDateTime(w.due_start, ctx.lang)}</Td>
            <Td><Link className="font-semibold text-brand underline" href={`/walks/${w.id}`}>{w.title}</Link> {w.is_adhoc && <Badge tone="info">{t.walk.adhoc}</Badge>}
              {Array.isArray(w.flags) && w.flags.length > 0 && <Badge tone="warn" className="ml-1">⚠ {w.flags.length}</Badge>}</Td>
            <Td>{(w.assignee as unknown as { full_name: string } | null)?.full_name ?? (w.assigned_role ? t.roles[w.assigned_role as keyof typeof t.roles] : "—")}</Td>
            <Td>{(w.performer as unknown as { full_name: string } | null)?.full_name ?? "—"}</Td>
            <Td>{w.points_done}/{w.points_total}</Td>
            <Td>{w.nok_count ? <Badge tone="nok">{w.nok_count}{w.critical_count ? ` (${w.critical_count}!)` : ""}</Badge> : "0"}</Td>
            <Td><Badge tone={walkTone[w.status]}>{t.walk.statuses[w.status as keyof typeof t.walk.statuses]}</Badge></Td>
          </tr>
        ))}
      </Table>
      {lk && (
        <Card title={t.walk.newAdhoc} className="mt-6">
          <form action={createAdhocWalk} className="grid gap-4 md:grid-cols-3">
            <Field label={t.schedules.template}><Select name="template_id" required>{(tpls ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label={t.schedules.assignUser}><Select name="assignee" required>{lk.members.map((m) => <option key={m.id} value={m.id}>{m.name} ({t.roles[m.role as keyof typeof t.roles]})</option>)}</Select></Field>
            <Field label={t.walk.dueStart}><Input type="datetime-local" name="due_start" required /></Field>
            <Field label={t.schedules.dueWindow + " (h)"}><Input type="number" name="hours" step="0.25" defaultValue={2} min={0.25} /></Field>
            <Field label={t.walk.note} className="md:col-span-2"><Input name="note" /></Field>
            <div><Button type="submit">{t.walk.newAdhoc}</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}

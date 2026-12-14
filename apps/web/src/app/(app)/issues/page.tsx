import Link from "next/link";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { lookups } from "@/lib/lookups";
import { Badge, Button, Card, Field, Input, PageHeader, Select, Table, Td, Textarea } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { PhotoUpload } from "@/components/photo-upload";
import { fmtDateTime, nowMs } from "@/lib/format";
import { issueTone, priorityTone } from "@/lib/status";
import { ISSUE_PRIORITIES, ISSUE_STATUSES } from "@/lib/types";
import { createIssue } from "./actions";

export default async function Issues({ searchParams }: { searchParams: Promise<{ status?: string; error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("issues").select("id, number, title, priority, status, due_at, is_repeat, escalation_level, created_at, cost, assignee:profiles!issues_assignee_id_fkey(full_name), locations(name)")
    .eq("org_id", ctx.org.org_id).order("created_at", { ascending: false }).limit(300);
  const st = sp.status ?? "open_all";
  if (st === "open_all") q = q.in("status", ["open", "in_progress", "resolved"]);
  else if ((ISSUE_STATUSES as readonly string[]).includes(st)) q = q.eq("status", st as "open");
  const [{ data }, lk] = await Promise.all([q, lookups(ctx.org.org_id)]);
  const now = nowMs();
  return (
    <>
      <PageHeader title={t.issues.title} />
      <div className="mb-4"><FormMessage sp={sp} okText={t.common.saved} /></div>
      <form className="mb-4 flex flex-wrap gap-2">
        <Select name="status" defaultValue={st} className="max-w-xs">
          <option value="open_all">{t.issues.statuses.open} / {t.issues.statuses.in_progress} / {t.issues.statuses.resolved}</option>
          <option value="all">{t.common.all}</option>
          {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{t.issues.statuses[s]}</option>)}
        </Select>
        <Button variant="secondary" type="submit">{t.common.filter}</Button>
      </form>
      <Table head={[t.issues.number, t.common.name, t.issues.priority, t.common.location, t.issues.assignee, t.issues.dueAt, t.common.status]}>
        {(data ?? []).map((i) => (
          <tr key={i.id}>
            <Td className="font-mono"><Link className="text-brand underline" href={`/issues/${i.id}`}>{i.number}</Link></Td>
            <Td>{i.title} {i.is_repeat && <Badge tone="warn">{t.issues.repeat}</Badge>} {i.escalation_level > 0 && <Badge tone="nok">↑{i.escalation_level}</Badge>}</Td>
            <Td><Badge tone={priorityTone[i.priority]}>{t.issues.priorities[i.priority as keyof typeof t.issues.priorities]}</Badge></Td>
            <Td>{(i.locations as unknown as { name: string } | null)?.name ?? "—"}</Td>
            <Td>{(i.assignee as unknown as { full_name: string } | null)?.full_name ?? "—"}</Td>
            <Td className={i.due_at && new Date(i.due_at).getTime() < now && ["open", "in_progress"].includes(i.status) ? "font-bold text-nok" : ""}>{fmtDateTime(i.due_at, ctx.lang)}</Td>
            <Td><Badge tone={issueTone[i.status]}>{t.issues.statuses[i.status as keyof typeof t.issues.statuses]}</Badge></Td>
          </tr>
        ))}
      </Table>
      {ctx.org.role !== "read_only" && (
        <Card title={t.issues.new} className="mt-6">
          <form action={createIssue} className="grid gap-4 md:grid-cols-3">
            <Field label={t.common.name} className="md:col-span-2"><Input name="title" required minLength={3} /></Field>
            <Field label={t.issues.priority}><Select name="priority" defaultValue="medium">{ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{t.issues.priorities[p]}</option>)}</Select></Field>
            <Field label={t.common.location}><Select name="location_id"><option value="">—</option>{lk.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
            <Field label={t.common.asset}><Select name="asset_id"><option value="">—</option>{lk.assets.map((l) => <option key={l.id} value={l.id}>{l.inventory_no} – {l.name}</option>)}</Select></Field>
            <Field label={t.issues.assignee}><Select name="assignee_id"><option value="">—</option>{lk.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
            <Field label={t.common.description} className="md:col-span-3"><Textarea name="description" /></Field>
            <Field label={t.issues.photosBefore} className="md:col-span-3"><PhotoUpload orgId={ctx.org.org_id} folder="issues" name="photos_before" multiple label={t.common.upload} /></Field>
            <div><Button type="submit">{t.common.save}</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}

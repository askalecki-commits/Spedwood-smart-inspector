import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { lookups } from "@/lib/lookups";
import { signUrls } from "@/lib/media";
import { Badge, Button, Card, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { PhotoUpload } from "@/components/photo-upload";
import { fmtDateTime } from "@/lib/format";
import { issueTone, priorityTone } from "@/lib/status";
import { ISSUE_PRIORITIES, ISSUE_STATUSES } from "@/lib/types";
import { updateIssue } from "../actions";

/* eslint-disable @next/next/no-img-element */
export default async function IssuePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const { id } = await params;
  const supabase = await createClient();
  const { data: i } = await supabase.from("issues")
    .select("*, reporter:profiles!issues_reporter_id_fkey(full_name), verifier:profiles!issues_verified_by_fkey(full_name), locations(name), control_points(code, name), assets(inventory_no, name)")
    .eq("id", id).maybeSingle();
  if (!i) notFound();
  const manage = can(ctx, "issues.manage");
  const editable = manage || i.assignee_id === ctx.userId;
  const lk = await lookups(ctx.org.org_id);
  const urls = await signUrls([...i.photos_before, ...i.photos_after]);
  const why = (i.five_why as string[] | null) ?? [];
  const statuses = manage ? ISSUE_STATUSES : (["open", "in_progress", "resolved"] as const);
  return (
    <>
      <PageHeader title={<>{i.number} · {i.title}</>} subtitle={<>
        <Badge tone={priorityTone[i.priority]}>{t.issues.priorities[i.priority as keyof typeof t.issues.priorities]}</Badge>{" "}
        <Badge tone={issueTone[i.status]}>{t.issues.statuses[i.status as keyof typeof t.issues.statuses]}</Badge>{" "}
        {i.is_repeat && <Badge tone="warn">{t.issues.repeat}</Badge>} · {t.issues.reporter}: {(i.reporter as unknown as { full_name: string } | null)?.full_name} · {fmtDateTime(i.created_at, ctx.lang)}
      </>} actions={<Link href="/issues" className="underline">{t.common.back}</Link>} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText={t.common.saved} /></div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={t.common.details}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted">{t.common.location}</dt><dd>{(i.locations as unknown as { name: string } | null)?.name ?? "—"}</dd>
            <dt className="text-muted">{t.nav.controlPoints}</dt><dd>{i.control_point_id ? <Link className="text-brand underline" href={`/control-points/${i.control_point_id}`}>{(i.control_points as unknown as { code: string; name: string }).code}</Link> : "—"}</dd>
            <dt className="text-muted">{t.common.asset}</dt><dd>{(i.assets as unknown as { inventory_no: string; name: string } | null)?.name ?? "—"}</dd>
            <dt className="text-muted">{t.walk.title}</dt><dd>{i.walk_id ? <Link className="text-brand underline" href={`/walks/${i.walk_id}`}>→</Link> : "—"}</dd>
            <dt className="text-muted">{t.issues.escalation}</dt><dd>{i.escalation_level}</dd>
            {i.verified_at && <><dt className="text-muted">{t.issues.verify}</dt><dd>{(i.verifier as unknown as { full_name: string } | null)?.full_name} · {fmtDateTime(i.verified_at, ctx.lang)}</dd></>}
          </dl>
          {i.description && <p className="mt-3 whitespace-pre-wrap">{i.description}</p>}
          <h3 className="mt-4 font-semibold">{t.issues.photosBefore}</h3>
          <div className="flex flex-wrap gap-2">{i.photos_before.map((p) => urls[p] && <a key={p} href={urls[p]} target="_blank"><img src={urls[p]} alt="" className="h-32 rounded-lg object-cover" /></a>)}</div>
        </Card>
        <form action={updateIssue}>
          <input type="hidden" name="id" value={id} />
          <fieldset disabled={!editable}>
            <Card title={`CAPA · ${t.issues.corrective}`}>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label={t.common.status}><Select name="status" defaultValue={i.status}>{statuses.map((s) => <option key={s} value={s}>{t.issues.statuses[s]}</option>)}</Select></Field>
                <Field label={t.issues.priority}><Select name="priority" defaultValue={i.priority} disabled={!manage}>{ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{t.issues.priorities[p]}</option>)}</Select></Field>
                <Field label={t.issues.assignee}><Select name="assignee_id" defaultValue={i.assignee_id ?? ""} disabled={!manage}><option value="">—</option>{lk.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
                <Field label={t.issues.dueAt}><Input type="datetime-local" name="due_at" disabled={!manage} defaultValue={i.due_at ? new Date(i.due_at).toISOString().slice(0, 16) : ""} /></Field>
                <Field label={`${t.issues.cost} (${i.currency})`}><Input type="number" step="0.01" min={0} name="cost" defaultValue={i.cost ?? ""} /></Field>
              </div>
              <fieldset className="mt-4"><legend className="mb-1 font-semibold">{t.issues.fiveWhy}</legend>
                {[1, 2, 3, 4, 5].map((n) => <Input key={n} name={`why${n}`} defaultValue={why[n - 1] ?? ""} placeholder={`${n}. ?`} className="mb-2" />)}
              </fieldset>
              <Field label={t.issues.rootCause}><Textarea name="root_cause" defaultValue={i.root_cause ?? ""} /></Field>
              <Field label={t.issues.corrective} className="mt-3"><Textarea name="corrective_action" defaultValue={i.corrective_action ?? ""} /></Field>
              <Field label={t.issues.preventive} className="mt-3"><Textarea name="preventive_action" defaultValue={i.preventive_action ?? ""} /></Field>
              <Field label={t.issues.photosAfter} className="mt-3"><PhotoUpload orgId={ctx.org.org_id} folder="issues" name="photos_after" multiple initial={i.photos_after} initialUrl={urls} label={t.common.upload} /></Field>
              {manage && <Field label={t.issues.verificationNote} className="mt-3"><Textarea name="verification_note" defaultValue={i.verification_note ?? ""} /></Field>}
              {editable && <Button type="submit" className="mt-4">{t.common.save}</Button>}
            </Card>
          </fieldset>
        </form>
      </div>
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { lookups } from "@/lib/lookups";
import { signUrls } from "@/lib/media";
import { contentSchema, contentPaths } from "@/lib/instruction";
import { Badge, Button, Card, DemoBadge, Field, Input, LinkButton, Notice, PageHeader, Table, Td } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { QrPanel } from "@/components/qr-panel";
import { fmtDateTime } from "@/lib/format";
import { revisionTone } from "@/lib/status";
import { MetaFields } from "../meta-fields";
import { ContentEditor } from "./content-editor";
import { InstructionView } from "@/components/instruction-view";
import { aiAvailable } from "@/lib/ai";
import { AiForm } from "@/components/ai/ai-forms";
import { aiDraftInstruction, aiTranslateInstruction } from "../../ai-actions";
import { LANGUAGES, LANGUAGE_NAMES } from "@/lib/i18n";
import { Select, Textarea } from "@/components/ui";
import { acknowledge, approveRevision, newRevision, rejectRevision, saveInstruction, submitRevision } from "../actions";

export default async function InstructionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string; error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: ins } = await supabase.from("instructions").select("*, departments(name), assets(inventory_no, name), responsible:profiles!instructions_responsible_user_id_fkey(full_name)").eq("id", id).maybeSingle();
  if (!ins) notFound();
  const editor = can(ctx, "instructions.edit");
  const ai = aiAvailable();
  const { data: revs } = await supabase.from("instruction_revisions")
    .select("id, revision_no, status, content, change_note, ai_generated, created_at, approved_at, rejected_reason, created_by, approver:profiles!instruction_revisions_approved_by_fkey(full_name), author:profiles!instruction_revisions_created_by_fkey(full_name)")
    .eq("instruction_id", id).order("revision_no", { ascending: false });
  const published = revs?.find((r) => r.id === ins.published_revision_id) ?? null;
  const open = revs?.find((r) => ["draft", "in_review", "rejected"].includes(r.status)) ?? null;
  const shown = sp.edit && editor && open ? open : published ?? (editor ? open : null);
  const content = contentSchema.parse(shown?.content ?? {});
  const urls = await signUrls(contentPaths(content));
  const [{ data: myAck }, { data: acks }, { data: codes }, lk] = await Promise.all([
    published ? supabase.from("instruction_acknowledgements").select("acknowledged_at").eq("revision_id", published.id).eq("user_id", ctx.userId).maybeSingle() : Promise.resolve({ data: null }),
    published && (editor || can(ctx, "reports.view")) ? supabase.from("instruction_acknowledgements").select("acknowledged_at, profiles(full_name)").eq("revision_id", published.id).order("acknowledged_at", { ascending: false }) : Promise.resolve({ data: [] }),
    supabase.from("qr_codes").select("id, token, status, print_count, last_printed_at, created_at, revoke_reason").eq("entity_type", "instruction").eq("entity_id", id).order("created_at", { ascending: false }),
    sp.edit && editor ? lookups(ctx.org.org_id) : Promise.resolve(null),
  ]);

  return (
    <>
      <PageHeader title={<>{ins.doc_number} · {ins.title} {ins.is_demo && <DemoBadge />}</>}
        subtitle={<>{t.instr.categories[ins.category as keyof typeof t.instr.categories]} · {(ins.departments as unknown as { name: string } | null)?.name ?? ""} {shown && <>· {t.instr.revision} {shown.revision_no} <Badge tone={revisionTone[shown.status]}>{t.instr.statuses[shown.status as keyof typeof t.instr.statuses]}</Badge></>}</>}
        actions={<>
          {published && <a className="rounded-lg border border-border px-4 py-2 font-semibold" href={`/api/instructions/${id}/pdf?format=A4`} target="_blank">{t.instr.pdfA4}</a>}
          {published && <a className="rounded-lg border border-border px-4 py-2 font-semibold" href={`/api/instructions/${id}/pdf?format=A3`} target="_blank">{t.instr.pdfA3}</a>}
          {editor && open && !sp.edit && <LinkButton href={`/instructions/${id}?edit=1`} variant="secondary">{t.common.edit}</LinkButton>}
          {editor && sp.edit && <LinkButton href={`/instructions/${id}`} variant="secondary">{t.common.back}</LinkButton>}
          <Link href="/instructions" className="self-center underline">{t.nav.instructions}</Link>
        </>} />
      <div className="mb-4 space-y-2"><FormMessage sp={sp} okText={sp.ok === "ai" ? t.ai.done : t.common.saved} />{ins.is_demo && <Notice tone="warn">{t.common.demoNotice}</Notice>}</div>

      {sp.edit && editor && open && lk && ai && open.status !== "in_review" && (
        <Card title={`✨ ${t.ai.title}`} className="mb-4">
          <AiForm action={aiDraftInstruction} label={t.ai.draftInstruction} working={t.ai.working} photosLabel={t.ai.photos}
            confirmText={content.steps.length || content.purpose ? t.ai.replaceWarning : undefined}>
            <input type="hidden" name="id" value={id} />
            <Field label={t.ai.notes}><Textarea name="notes" rows={4} maxLength={6000} /></Field>
          </AiForm>
          <p className="mt-2 text-xs text-muted">{t.ai.humanReview}</p>
        </Card>
      )}
      {sp.edit && editor && open && lk ? (
        <form action={saveInstruction} className="space-y-4">
          <input type="hidden" name="id" value={id} /><input type="hidden" name="revision_id" value={open.status === "in_review" ? "" : open.id} />
          <Card title={t.common.details}><MetaFields t={t} lk={lk} m={ins} /></Card>
          {open.status === "in_review" ? <Notice tone="warn">{t.instr.statuses.in_review}</Notice> : (
            <Card title={`${t.instr.revision} ${open.revision_no}`}>
              <ContentEditor initial={content} orgId={ctx.org.org_id} urls={urls} l={{ ...t.instr, remove: t.common.remove, upload: t.common.upload }} />
              <Field label={t.instr.changeNote} className="mt-4"><Input name="change_note" defaultValue={open.change_note ?? ""} /></Field>
            </Card>
          )}
          <Button type="submit">{t.common.save}</Button>
        </form>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            {shown ? <InstructionView c={content} urls={urls} t={t} /> : <Notice>{t.common.empty}</Notice>}
            {published && shown?.id === published.id && (
              myAck ? <Notice tone="ok">✓ {t.instr.acknowledge} – {fmtDateTime(myAck.acknowledged_at, ctx.lang)}</Notice> : (
                <form action={acknowledge}><input type="hidden" name="id" value={id} /><input type="hidden" name="revision_id" value={published.id} />
                  <Button type="submit" className="w-full text-lg">✓ {t.instr.acknowledge}</Button></form>
              )
            )}
          </div>
          <div className="space-y-4">
            {editor && open && (
              <Card title={`${t.instr.revision} ${open.revision_no}: ${t.instr.statuses[open.status as keyof typeof t.instr.statuses]}`}>
                {open.ai_generated && <Badge tone="info">{t.instr.aiGenerated}</Badge>}
                {open.rejected_reason && <Notice tone="nok">{open.rejected_reason}</Notice>}
                <p className="my-2 text-xs text-muted">{t.instr.fourEyes}</p>
                {(open.status === "draft" || open.status === "rejected") && (
                  <form action={submitRevision}><input type="hidden" name="id" value={id} /><input type="hidden" name="revision_id" value={open.id} /><Button className="w-full" type="submit">{t.instr.submit}</Button></form>
                )}
                {open.status === "in_review" && can(ctx, "instructions.approve") && (
                  <div className="space-y-2">
                    <form action={approveRevision}><input type="hidden" name="id" value={id} /><input type="hidden" name="revision_id" value={open.id} /><Button className="w-full" type="submit">{t.instr.approve}</Button></form>
                    <form action={rejectRevision} className="space-y-2"><input type="hidden" name="id" value={id} /><input type="hidden" name="revision_id" value={open.id} />
                      <Input name="reason" placeholder={t.common.reason} required /><Button variant="danger" className="w-full" type="submit">{t.instr.reject}</Button></form>
                  </div>
                )}
              </Card>
            )}
            {editor && ai && shown && (
              <Card title={`✨ ${t.ai.translate}`}>
                <AiForm action={aiTranslateInstruction} label={t.ai.translateBtn} working={t.ai.working}>
                  <input type="hidden" name="id" value={id} />
                  <Field label={t.ai.translateTo}>
                    <Select name="target">{LANGUAGES.filter((l) => l !== ins.language).map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l]}</option>)}</Select>
                  </Field>
                </AiForm>
                <p className="mt-2 text-xs text-muted">{t.ai.translateHint}</p>
              </Card>
            )}
            {editor && !open && (
              <Card><form action={newRevision} className="space-y-2"><input type="hidden" name="id" value={id} />
                <Input name="change_note" placeholder={t.instr.changeNote} /><Button className="w-full" type="submit">+ {t.instr.newRevision}</Button></form></Card>
            )}
            <QrPanel t={t} codes={codes ?? []} canManage={can(ctx, "qr.manage")} back={`/instructions/${id}`} lang={ctx.lang} />
            {editor && (
              <Card title={t.instr.revisions}>
                <Table head={[t.instr.revision, t.common.status, t.instr.approvedBy, t.instr.changeNote]}>
                  {(revs ?? []).map((r) => (
                    <tr key={r.id}><Td>{r.revision_no}</Td><Td><Badge tone={revisionTone[r.status]}>{t.instr.statuses[r.status as keyof typeof t.instr.statuses]}</Badge></Td>
                      <Td>{(r.approver as unknown as { full_name: string } | null)?.full_name ?? "—"}<div className="text-xs text-muted">{fmtDateTime(r.approved_at, ctx.lang)}</div></Td>
                      <Td className="text-sm">{r.change_note}</Td></tr>
                  ))}
                </Table>
              </Card>
            )}
            {acks && acks.length > 0 && (
              <Card title={`${t.instr.acknowledgements} (${acks.length})`}>
                <ul className="space-y-1 text-sm">{acks.map((a, i) => <li key={i}>{(a.profiles as unknown as { full_name: string } | null)?.full_name} · {fmtDateTime(a.acknowledged_at, ctx.lang)}</li>)}</ul>
              </Card>
            )}
          </div>
        </div>
      )}
    </>
  );
}

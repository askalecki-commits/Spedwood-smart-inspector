import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { signUrls } from "@/lib/media";
import { Badge, Card, Notice, PageHeader, Stat, Table, Td } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { fmtDateTime } from "@/lib/format";
import { resultTone, walkTone } from "@/lib/status";
import { cancelWalk } from "../actions";

type Flag = { code: string; severity: string; control_point_id?: string; details?: Record<string, unknown> };
type Answer = { item_id: string; value: unknown; passed: boolean | null };
type Item = { id: string; question: string; unit: string | null };

export default async function WalkDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const { id } = await params;
  const supabase = await createClient();
  const { data: w } = await supabase.from("walks")
    .select("*, performer:profiles!walks_performed_by_fkey(full_name), assignee:profiles!walks_assigned_user_id_fkey(full_name)")
    .eq("id", id).maybeSingle();
  if (!w) notFound();
  const [{ data: tps }, { data: results }] = await Promise.all([
    supabase.from("walk_template_points").select("control_point_id, position, required, control_points(code, name)").eq("template_id", w.walk_template_id).order("position"),
    supabase.from("walk_point_results").select("*, profiles(full_name)").eq("walk_id", id),
  ]);
  const byCp = new Map((results ?? []).map((r) => [r.control_point_id, r]));
  const urls = await signUrls((results ?? []).flatMap((r) => r.photo_paths));
  const flags = (w.flags as unknown as Flag[]) ?? [];
  const cpName = new Map((tps ?? []).map((p) => [p.control_point_id, (p.control_points as unknown as { code: string }).code]));
  return (
    <>
      <PageHeader title={w.title} subtitle={`${fmtDateTime(w.due_start, ctx.lang)} – ${fmtDateTime(w.due_end, ctx.lang)}`}
        actions={<><Badge tone={walkTone[w.status]} className="text-base">{t.walk.statuses[w.status as keyof typeof t.walk.statuses]}</Badge><Link href="/walks" className="underline">{t.common.back}</Link></>} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText={t.common.saved} /></div>
      {w.note && <Notice>{t.walk.note}: {w.note}</Notice>}
      <div className="my-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label={t.walk.performer} value={<span className="text-lg">{(w.performer as unknown as { full_name: string } | null)?.full_name ?? "—"}</span>} />
        <Stat label={t.walk.progress} value={`${w.points_done}/${w.points_total}`} />
        <Stat label={t.walk.score} value={w.score ?? "—"} />
        <Stat label={t.walk.startedAt} value={<span className="text-lg">{fmtDateTime(w.started_at, ctx.lang)}</span>} />
        <Stat label={t.walk.completedAt} value={<span className="text-lg">{fmtDateTime(w.completed_at, ctx.lang)}</span>} />
        <Stat label={t.walk.syncedAt} value={<span className="text-lg">{fmtDateTime(w.last_synced_at, ctx.lang)}</span>} />
      </div>
      {flags.length > 0 && (
        <Card title={`⚠ ${t.walk.flags}`} className="mb-4 border-warn">
          <p className="mb-2 text-sm text-muted">{t.walk.flagsHelp}</p>
          <ul className="space-y-1">{flags.map((f, i) => (
            <li key={i}><Badge tone={f.severity === "critical" ? "nok" : f.severity === "warning" ? "warn" : "info"}>{f.severity}</Badge>{" "}
              {t.walk.flagCodes[f.code as keyof typeof t.walk.flagCodes] ?? f.code}{f.control_point_id ? ` · ${cpName.get(f.control_point_id) ?? ""}` : ""}
              {f.details ? <span className="text-sm text-muted"> {JSON.stringify(f.details)}</span> : null}</li>
          ))}</ul>
        </Card>
      )}
      <div className="space-y-3">
        {(tps ?? []).map((p) => {
          const cp = p.control_points as unknown as { code: string; name: string };
          const r = byCp.get(p.control_point_id);
          const snapshot = (r?.checklist_snapshot as unknown as Item[]) ?? [];
          const q = new Map(snapshot.map((i) => [i.id, i]));
          return (
            <Card key={p.control_point_id} title={<>{p.position}. {cp.code} · {cp.name} {!p.required && <Badge>{t.common.optional}</Badge>}</>}
              actions={r ? <Badge tone={resultTone[r.status]}>{t.walk.results[r.status as keyof typeof t.walk.results]}</Badge> : <Badge tone={p.required ? "warn" : "idle"}>{t.walk.notChecked}</Badge>}>
              {r && (
                <div className="space-y-2 text-sm">
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-muted">
                    <span>{t.common.user}: <b className="text-text">{(r.profiles as unknown as { full_name: string } | null)?.full_name}</b></span>
                    <span>{t.walk.scannedAt}: {fmtDateTime(r.scanned_at, ctx.lang)} ({r.scan_method ?? "—"})</span>
                    <span>{t.walk.finishedAt}: {fmtDateTime(r.finished_at, ctx.lang)}</span>
                    <span>{t.walk.receivedAt}: {fmtDateTime(r.received_at, ctx.lang)}</span>
                    {r.score != null && <span>{t.walk.score}: {r.score}</span>}
                  </div>
                  {(r.na_reason || r.skip_reason || r.comment) && <p><b>{t.common.comment}:</b> {r.na_reason ?? r.skip_reason ?? r.comment}</p>}
                  {(r.answers as unknown as Answer[]).length > 0 && (
                    <Table head={[t.checklist.question, t.walk.answers, ""]}>
                      {(r.answers as unknown as Answer[]).map((a) => (
                        <tr key={a.item_id}><Td>{q.get(a.item_id)?.question ?? a.item_id}</Td>
                          <Td>{typeof a.value === "object" ? JSON.stringify(a.value) : String(a.value)} {q.get(a.item_id)?.unit ?? ""}</Td>
                          <Td>{a.passed === true ? <Badge tone="ok">✓</Badge> : a.passed === false ? <Badge tone="nok">✗</Badge> : null}</Td></tr>
                      ))}
                    </Table>
                  )}
                  <div className="flex flex-wrap gap-2">{r.photo_paths.map((ph) => urls[ph] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <a key={ph} href={urls[ph]} target="_blank"><img src={urls[ph]} alt="" className="h-28 w-28 rounded-lg object-cover" /></a>))}</div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
      {can(ctx, "walks.manage") && ["planned", "missed"].includes(w.status) && (
        <form action={cancelWalk} className="mt-6"><input type="hidden" name="id" value={id} /><button className="rounded-lg border border-nok px-4 py-2 font-semibold text-nok">{t.walk.cancelWalk}</button></form>
      )}
    </>
  );
}

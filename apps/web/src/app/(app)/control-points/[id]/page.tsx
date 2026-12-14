import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { lookups } from "@/lib/lookups";
import { signUrls } from "@/lib/media";
import { Badge, Card, DemoBadge, PageHeader, Table, Td } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { QrPanel } from "@/components/qr-panel";
import { fmtDateTime } from "@/lib/format";
import { issueTone, resultTone } from "@/lib/status";
import { ControlPointForm } from "../cp-form";

export default async function CPDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const { id } = await params;
  const supabase = await createClient();
  const { data: cp } = await supabase.from("control_points").select("*").eq("id", id).eq("org_id", ctx.org.org_id).maybeSingle();
  if (!cp) notFound();
  const [lk, { data: codes }, { data: results }, { data: issues }] = await Promise.all([
    lookups(ctx.org.org_id),
    supabase.from("qr_codes").select("id, token, status, print_count, last_printed_at, created_at, revoke_reason").eq("entity_type", "control_point").eq("entity_id", id).order("created_at", { ascending: false }),
    supabase.from("walk_point_results").select("id, walk_id, status, finished_at, comment, photo_paths, score, profiles(full_name)").eq("control_point_id", id).order("finished_at", { ascending: false }).limit(50),
    supabase.from("issues").select("id, number, title, status, priority, created_at").eq("control_point_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  const urls = await signUrls([cp.place_photo_path, cp.reference_photo_path, ...(results ?? []).flatMap((r) => r.photo_paths)]);
  const editable = can(ctx, "control_points.manage");
  return (
    <>
      <PageHeader title={<>{cp.code} · {cp.name} {cp.is_demo && <DemoBadge />}</>} actions={<Link href="/control-points" className="underline">{t.common.back}</Link>} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText={t.common.saved} /></div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <ControlPointForm t={t} lk={lk} cp={cp} orgId={ctx.org.org_id} urls={urls} readOnly={!editable} />
        <div className="space-y-4">
          <QrPanel t={t} codes={codes ?? []} canManage={can(ctx, "qr.manage")} back={`/control-points/${id}`} lang={ctx.lang} />
        </div>
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card title={t.cp.history}>
          <Table head={[t.walk.finishedAt, t.common.user, t.common.status, t.walk.score, t.common.comment]}>
            {(results ?? []).map((r) => (
              <tr key={r.id}>
                <Td><Link className="text-brand underline" href={`/walks/${r.walk_id}`}>{fmtDateTime(r.finished_at, ctx.lang)}</Link></Td>
                <Td>{(r.profiles as unknown as { full_name: string } | null)?.full_name}</Td>
                <Td><Badge tone={resultTone[r.status]}>{t.walk.results[r.status as keyof typeof t.walk.results]}</Badge></Td>
                <Td>{r.score ?? "—"}</Td>
                <Td>{r.comment}<div className="flex gap-1">{r.photo_paths.map((p) => urls[p] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <a key={p} href={urls[p]} target="_blank"><img src={urls[p]} alt="" className="h-12 w-12 rounded object-cover" /></a>))}</div></Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title={t.cp.issues}>
          <Table head={[t.issues.number, t.common.name, t.issues.priority, t.common.status]}>
            {(issues ?? []).map((i) => (
              <tr key={i.id}>
                <Td><Link className="text-brand underline" href={`/issues/${i.id}`}>{i.number}</Link></Td><Td>{i.title}</Td>
                <Td>{t.issues.priorities[i.priority as keyof typeof t.issues.priorities]}</Td>
                <Td><Badge tone={issueTone[i.status]}>{t.issues.statuses[i.status as keyof typeof t.issues.statuses]}</Badge></Td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}

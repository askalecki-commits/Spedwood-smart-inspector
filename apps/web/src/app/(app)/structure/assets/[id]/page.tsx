import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { lookups } from "@/lib/lookups";
import { signUrls } from "@/lib/media";
import { fmtDateTime } from "@/lib/format";
import { issueTone, resultTone } from "@/lib/status";
import { Badge, Button, Card, DemoBadge, Field, Input, PageHeader, Select, Table, Td, Textarea } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { PhotoUpload } from "@/components/photo-upload";
import { QrPanel } from "@/components/qr-panel";
import { saveAsset } from "../../actions";

const STATUSES = ["in_service", "maintenance", "out_of_service", "decommissioned"] as const;

/** Machine / equipment card: master data, photos, QR, linked control points and instructions, inspection history, open issues. */
export default async function AssetCard({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { id } = await params;
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const s = t.structure;
  const supabase = await createClient();
  const org = ctx.org.org_id;
  const { data: a } = await supabase.from("assets").select("*").eq("id", id).eq("org_id", org).maybeSingle();
  if (!a) notFound();

  const [lk, { data: codes }, { data: points }, { data: instructions }, { data: issues }] = await Promise.all([
    lookups(org),
    supabase.from("qr_codes").select("id, token, status, print_count, last_printed_at, created_at, revoke_reason").eq("entity_type", "asset").eq("entity_id", id).order("created_at", { ascending: false }),
    supabase.from("control_points").select("id, code, name, active").eq("asset_id", id).eq("org_id", org).order("code"),
    supabase.from("instructions").select("id, doc_number, title, status").eq("asset_id", id).eq("org_id", org).order("doc_number"),
    supabase.from("issues").select("id, number, title, status, priority, created_at").eq("asset_id", id).eq("org_id", org)
      .not("status", "in", "(closed,verified,rejected)").order("created_at", { ascending: false }).limit(50),
  ]);
  const pointIds = (points ?? []).map((p) => p.id);
  const { data: results } = pointIds.length
    ? await supabase.from("walk_point_results").select("id, walk_id, status, finished_at, comment, control_point_id")
        .in("control_point_id", pointIds).order("finished_at", { ascending: false }).limit(50)
    : { data: [] as { id: string; walk_id: string; status: string; finished_at: string | null; comment: string | null; control_point_id: string }[] };
  const pointCode = Object.fromEntries((points ?? []).map((p) => [p.id, p.code]));
  const urls = await signUrls(a.photo_paths);
  const editable = can(ctx, "structure.manage");

  return (
    <>
      <PageHeader title={<>{a.inventory_no} · {a.name} {a.is_demo && <DemoBadge />}</>} actions={<Link href="/structure?tab=assets" className="underline">{t.common.back}</Link>} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText={t.common.saved} /></div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card title={t.common.details}>
          <form action={saveAsset} className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="id" value={a.id} />
            <fieldset disabled={!editable} className="contents">
              <Field label={s.inventoryNo}><Input name="inventory_no" defaultValue={a.inventory_no} required /></Field>
              <Field label={t.common.name}><Input name="name" defaultValue={a.name} required /></Field>
              <Field label={s.assetType}><Input name="asset_type" defaultValue={a.asset_type} required /></Field>
              <Field label={t.common.status}>
                <Select name="status" defaultValue={a.status}>{STATUSES.map((k) => <option key={k} value={k}>{s.assetStatus[k]}</option>)}</Select>
              </Field>
              <Field label={s.manufacturer}><Input name="manufacturer" defaultValue={a.manufacturer ?? ""} /></Field>
              <Field label={s.model}><Input name="model" defaultValue={a.model ?? ""} /></Field>
              <Field label={s.serial}><Input name="serial_no" defaultValue={a.serial_no ?? ""} /></Field>
              <Field label={s.productionYear}><Input name="production_year" type="number" min={1900} max={2200} defaultValue={a.production_year ?? ""} /></Field>
              <Field label={t.common.location}>
                <Select name="location_id" defaultValue={a.location_id ?? ""}><option value="">{t.common.none}</option>{lk.locations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
              </Field>
              <Field label={t.common.department}>
                <Select name="department_id" defaultValue={a.department_id ?? ""}><option value="">{t.common.none}</option>{lk.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
              </Field>
              <Field label={s.notes} className="md:col-span-2"><Textarea name="notes" rows={3} defaultValue={a.notes ?? ""} /></Field>
              <Field label={t.common.photos} className="md:col-span-2">
                {editable
                  ? <PhotoUpload orgId={org} folder="assets" name="photo_paths" multiple initial={a.photo_paths} initialUrl={urls} label={t.common.upload} />
                  : <div className="flex flex-wrap gap-2">{a.photo_paths.map((p: string) => urls[p] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <a key={p} href={urls[p]} target="_blank"><img src={urls[p]} alt="" className="h-24 w-24 rounded object-cover" /></a>))}</div>}
              </Field>
              {editable && <div className="md:col-span-2"><Button type="submit">{t.common.save}</Button></div>}
            </fieldset>
          </form>
        </Card>
        <div className="space-y-4">
          <QrPanel t={t} codes={codes ?? []} canManage={can(ctx, "qr.manage")} back={`/structure/assets/${id}`} lang={ctx.lang} />
        </div>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card title={s.linkedPoints}>
          <Table head={[t.common.code, t.common.name]} empty={!points?.length}>
            {(points ?? []).map((p) => <tr key={p.id}><Td className="font-mono"><Link className="text-brand underline" href={`/control-points/${p.id}`}>{p.code}</Link></Td><Td>{p.name}</Td></tr>)}
          </Table>
        </Card>
        <Card title={s.linkedInstructions}>
          <Table head={[t.common.code, t.common.name, t.common.status]} empty={!instructions?.length}>
            {(instructions ?? []).map((i) => <tr key={i.id}><Td className="font-mono"><Link className="text-brand underline" href={`/instructions/${i.id}`}>{i.doc_number}</Link></Td><Td>{i.title}</Td><Td>{i.status}</Td></tr>)}
          </Table>
        </Card>
        <Card title={s.inspections}>
          <Table head={[t.walk.finishedAt, t.common.code, t.common.status, t.common.comment]} empty={!results?.length}>
            {(results ?? []).map((r) => (
              <tr key={r.id}>
                <Td><Link className="text-brand underline" href={`/walks/${r.walk_id}`}>{fmtDateTime(r.finished_at, ctx.lang)}</Link></Td>
                <Td className="font-mono">{pointCode[r.control_point_id]}</Td>
                <Td><Badge tone={resultTone[r.status]}>{t.walk.results[r.status as keyof typeof t.walk.results]}</Badge></Td>
                <Td>{r.comment}</Td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card title={s.openIssues}>
          <Table head={[t.issues.number, t.common.name, t.issues.priority, t.common.status]} empty={!issues?.length}>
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

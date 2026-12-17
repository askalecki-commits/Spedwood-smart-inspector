import Link from "next/link";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Badge, DemoBadge, Input, LinkButton, PageHeader, Select, Table, Td } from "@/components/ui";
import { lookups } from "@/lib/lookups";

export default async function ControlPoints({ searchParams }: { searchParams: Promise<{ q?: string; dep?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("control_points")
    .select("id, code, name, active, is_demo, expected_duration_seconds, locations(name), departments(name), checklist_templates(name)")
    .eq("org_id", ctx.org.org_id).order("code");
  if (sp.q) q = q.or(`name.ilike.%${sp.q.replace(/[%,()]/g, "")}%,code.ilike.%${sp.q.replace(/[%,()]/g, "")}%`);
  if (sp.dep) q = q.eq("department_id", sp.dep);
  const [{ data }, lk] = await Promise.all([q, lookups(ctx.org.org_id)]);
  return (
    <>
      <PageHeader title={t.cp.title} actions={can(ctx, "control_points.manage") && (
        <div className="flex flex-wrap gap-2">
          <LinkButton variant="secondary" href="/control-points/quick">⚡ {t.starter.quick}</LinkButton>
          <LinkButton href="/control-points/new">+ {t.cp.new}</LinkButton>
        </div>
      )} />
      <form className="mb-4 flex flex-wrap gap-2">
        <Input name="q" defaultValue={sp.q} placeholder={t.common.search} className="max-w-xs" />
        <Select name="dep" defaultValue={sp.dep ?? ""} className="max-w-xs">
          <option value="">{t.common.department}: {t.common.all}</option>
          {lk.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <button className="rounded-lg border border-border px-4 font-semibold">{t.common.filter}</button>
      </form>
      <Table head={[t.common.code, t.common.name, t.common.location, t.common.department, t.cp.checklist, t.common.status]}>
        {(data ?? []).map((cp) => (
          <tr key={cp.id}>
            <Td className="font-mono">{cp.code}</Td>
            <Td><Link className="font-semibold text-brand underline" href={`/control-points/${cp.id}`}>{cp.name}</Link> {cp.is_demo && <DemoBadge />}</Td>
            <Td>{(cp.locations as unknown as { name: string } | null)?.name ?? "—"}</Td>
            <Td>{(cp.departments as unknown as { name: string } | null)?.name ?? "—"}</Td>
            <Td>{(cp.checklist_templates as unknown as { name: string } | null)?.name ?? "—"}</Td>
            <Td>{cp.active ? <Badge tone="ok">{t.common.active}</Badge> : <Badge>{t.common.inactive}</Badge>}</Td>
          </tr>
        ))}
      </Table>
    </>
  );
}

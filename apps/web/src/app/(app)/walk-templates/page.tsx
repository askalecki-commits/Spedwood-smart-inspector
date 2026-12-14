import Link from "next/link";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, DemoBadge, Input, PageHeader, Select, Table, Td } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { createWalkTemplate, createWalkType } from "./actions";

export default async function WalkTemplates({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext("walks.manage");
  const t = getDict(ctx.lang);
  const supabase = await createClient();
  const [{ data: types }, { data: tpls }] = await Promise.all([
    supabase.from("walk_types").select("id, name, color, is_demo").eq("org_id", ctx.org.org_id).order("name"),
    supabase.from("walk_templates").select("id, name, active, is_demo, enforce_order, walk_types(name, color), walk_template_points(count)").eq("org_id", ctx.org.org_id).order("name"),
  ]);
  return (
    <>
      <PageHeader title={t.templates.title} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText={t.common.saved} /></div>
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card>
            <form action={createWalkTemplate} className="flex flex-wrap gap-2">
              <Input name="name" placeholder={t.common.name} required className="max-w-sm" />
              <Select name="walk_type_id" required className="max-w-xs">{(types ?? []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select>
              <Button type="submit">+ {t.templates.newTemplate}</Button>
            </form>
          </Card>
          <Table head={[t.common.name, t.templates.type, t.walk.points, t.templates.enforceOrder, t.common.status]}>
            {(tpls ?? []).map((w) => {
              const ty = w.walk_types as unknown as { name: string; color: string } | null;
              return (
                <tr key={w.id}>
                  <Td><Link className="font-semibold text-brand underline" href={`/walk-templates/${w.id}`}>{w.name}</Link> {w.is_demo && <DemoBadge />}</Td>
                  <Td><span className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: ty?.color }} />{ty?.name}</Td>
                  <Td>{(w.walk_template_points as unknown as { count: number }[])[0]?.count ?? 0}</Td>
                  <Td>{w.enforce_order ? t.common.yes : t.common.no}</Td>
                  <Td>{w.active ? <Badge tone="ok">{t.common.active}</Badge> : <Badge>{t.common.inactive}</Badge>}</Td>
                </tr>
              );
            })}
          </Table>
        </div>
        <Card title={t.templates.types}>
          <ul className="mb-4 space-y-1">
            {(types ?? []).map((w) => <li key={w.id} className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-full" style={{ background: w.color }} />{w.name}</li>)}
          </ul>
          <form action={createWalkType} className="space-y-2">
            <Input name="name" placeholder={t.templates.newType} required />
            <div className="flex gap-2"><input type="color" name="color" defaultValue="#1F6FB2" className="h-11 w-16 rounded" aria-label={t.templates.color} /><Button type="submit">{t.common.add}</Button></div>
          </form>
        </Card>
      </div>
    </>
  );
}

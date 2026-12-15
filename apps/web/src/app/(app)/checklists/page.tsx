import Link from "next/link";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, DemoBadge, Input, Notice, PageHeader, Table, Td } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { createTemplate } from "./actions";

export default async function Checklists({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext("checklists.manage");
  const t = getDict(ctx.lang);
  const supabase = await createClient();
  const { data } = await supabase.from("checklist_templates").select("id, name, version, standards, is_demo, active, checklist_items(count)")
    .eq("org_id", ctx.org.org_id).order("name");
  return (
    <>
      <PageHeader title={t.checklist.title} />
      <div className="mb-4 space-y-2"><FormMessage sp={await searchParams} okText={t.common.saved} /><Notice>{t.checklist.standardsNote}</Notice></div>
      <Card className="mb-4">
        <form action={createTemplate} className="flex flex-wrap gap-2">
          <Input name="name" placeholder={t.common.name} required className="max-w-md" />
          <Button type="submit">+ {t.checklist.new}</Button>
        </form>
      </Card>
      <Table head={[t.common.name, t.checklist.items, t.checklist.standards, "v", t.common.status]}>
        {(data ?? []).map((c) => (
          <tr key={c.id}>
            <Td><Link className="font-semibold text-brand underline" href={`/checklists/${c.id}`}>{c.name}</Link> {c.is_demo && <DemoBadge />}</Td>
            <Td>{(c.checklist_items as unknown as { count: number }[])[0]?.count ?? 0}</Td>
            <Td>{c.standards.map((s) => <Badge key={s} className="mr-1">{s}</Badge>)}</Td>
            <Td>{c.version}</Td>
            <Td>{c.active ? <Badge tone="ok">{t.common.active}</Badge> : <Badge>{t.common.inactive}</Badge>}</Td>
          </tr>
        ))}
      </Table>
    </>
  );
}

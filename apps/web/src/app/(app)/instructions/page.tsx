import Link from "next/link";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Badge, DemoBadge, Input, LinkButton, PageHeader, Select, Table, Td } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { revisionTone } from "@/lib/status";
import { INSTRUCTION_CATEGORIES } from "@/lib/types";

export default async function Instructions({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("instructions").select("id, doc_number, title, category, status, updated_at, is_demo, published_revision_id, departments(name), instruction_revisions!instruction_revisions_instruction_id_fkey(revision_no, status)")
    .eq("org_id", ctx.org.org_id).order("doc_number");
  if (sp.cat && (INSTRUCTION_CATEGORIES as readonly string[]).includes(sp.cat)) q = q.eq("category", sp.cat as "hse");
  if (sp.q) q = q.or(`title.ilike.%${sp.q.replace(/[%,()]/g, "")}%,doc_number.ilike.%${sp.q.replace(/[%,()]/g, "")}%`);
  const { data } = await q;
  return (
    <>
      <PageHeader title={t.instr.title} actions={can(ctx, "instructions.edit") && <LinkButton href="/instructions/new">+ {t.instr.new}</LinkButton>} />
      <form className="mb-4 flex flex-wrap gap-2">
        <Input name="q" defaultValue={sp.q} placeholder={t.common.search} className="max-w-xs" />
        <Select name="cat" defaultValue={sp.cat ?? ""} className="max-w-xs"><option value="">{t.instr.category}: {t.common.all}</option>
          {INSTRUCTION_CATEGORIES.map((c) => <option key={c} value={c}>{t.instr.categories[c]}</option>)}</Select>
        <button className="rounded-lg border border-border px-4 font-semibold">{t.common.filter}</button>
      </form>
      <Table head={[t.instr.docNumber, t.common.name, t.instr.category, t.common.department, t.instr.revision, t.common.status, t.common.updated]}>
        {(data ?? []).map((i) => {
          const revs = (i.instruction_revisions as unknown as { revision_no: number; status: string }[]) ?? [];
          const latest = revs.sort((a, b) => b.revision_no - a.revision_no)[0];
          return (
            <tr key={i.id}>
              <Td className="font-mono">{i.doc_number}</Td>
              <Td><Link className="font-semibold text-brand underline" href={`/instructions/${i.id}`}>{i.title}</Link> {i.is_demo && <DemoBadge />}</Td>
              <Td>{t.instr.categories[i.category as keyof typeof t.instr.categories]}</Td>
              <Td>{(i.departments as unknown as { name: string } | null)?.name ?? "—"}</Td>
              <Td>{latest ? `${latest.revision_no}` : "—"}</Td>
              <Td>{latest && <Badge tone={revisionTone[latest.status]}>{t.instr.statuses[latest.status as keyof typeof t.instr.statuses]}</Badge>}
                {i.published_revision_id && latest?.status !== "approved" && <Badge tone="ok" className="ml-1">{t.instr.published}</Badge>}</Td>
              <Td>{fmtDate(i.updated_at, ctx.lang)}</Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}

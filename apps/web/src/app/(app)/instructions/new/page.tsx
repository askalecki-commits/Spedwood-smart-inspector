import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { lookups } from "@/lib/lookups";
import { Button, Card, PageHeader } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { createInstruction } from "../actions";
import { MetaFields } from "../meta-fields";

export default async function NewInstruction({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const ctx = await requireContext("instructions.edit");
  const t = getDict(ctx.lang);
  const lk = await lookups(ctx.org.org_id);
  return (
    <>
      <PageHeader title={t.instr.new} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText="" /></div>
      <form action={createInstruction}><Card><MetaFields t={t} lk={lk} m={{ language: ctx.lang }} /><Button className="mt-4" type="submit">{t.common.save}</Button></Card></form>
    </>
  );
}

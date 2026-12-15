import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { signUrls } from "@/lib/media";
import { contentPaths, contentSchema } from "@/lib/instruction";
import { fmtDateTime } from "@/lib/format";
import { fill } from "@/lib/field-rules";
import { InstructionView } from "@/components/instruction-view";
import { acknowledgeField } from "../../actions";

export const metadata = { title: "Instrukcja" };

/** Phone view of the published revision of an instruction, with read confirmation. */
export default async function FieldInstruction({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const ctx = await requireContext("walks.execute");
  const t = getDict(ctx.lang);
  const f = t.field;
  const { id } = await params;
  const { error } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: ins } = await supabase.from("instructions").select("id, doc_number, title, category, workstation, published_revision_id").eq("id", id).maybeSingle();
  // Workers see only approved instructions (RLS); a draft's QR code must explain itself instead of a bare 404.
  if (!ins?.published_revision_id) return <Unavailable text={f.notPublished} back={f.instructions} />;
  const [{ data: rev }, { data: ack }] = await Promise.all([
    supabase.from("instruction_revisions").select("id, revision_no, content, approved_at").eq("id", ins.published_revision_id).eq("status", "approved").maybeSingle(),
    supabase.from("instruction_acknowledgements").select("acknowledged_at").eq("revision_id", ins.published_revision_id).eq("user_id", ctx.userId).maybeSingle(),
  ]);
  if (!rev) return <Unavailable text={f.notPublished} back={f.instructions} />;
  const content = contentSchema.parse(rev.content ?? {});
  const urls = await signUrls(contentPaths(content));
  return (
    <div className="space-y-4 p-4 pb-32">
      <Link href="/inspect/instructions" className="text-brand underline">← {f.instructions}</Link>
      <div>
        <p className="text-sm text-muted">{ins.doc_number} · {fill(f.revision, { no: rev.revision_no })} · {t.instr.categories[ins.category as keyof typeof t.instr.categories] ?? ins.category}</p>
        <h1 className="text-2xl font-bold">{ins.title}</h1>
        {ins.workstation && <p>{ins.workstation}</p>}
      </div>
      <InstructionView c={content} urls={urls} t={t} />
      {error && <p role="alert" className="rounded-xl bg-nok/15 p-3 font-semibold text-nok">{error}</p>}
      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-xl border-t border-border bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {ack ? (
          <p className="rounded-xl bg-ok/15 p-4 text-center font-semibold text-ok">✓ {fill(f.acknowledged, { date: fmtDateTime(ack.acknowledged_at, ctx.lang) })}</p>
        ) : (
          <form action={acknowledgeField}>
            <input type="hidden" name="id" value={ins.id} /><input type="hidden" name="revision_id" value={rev.id} />
            <button className="min-h-16 w-full rounded-xl bg-brand text-lg font-bold text-brand-contrast">✓ {f.acknowledge}</button>
          </form>
        )}
      </div>
    </div>
  );
}

function Unavailable({ text, back }: { text: string; back: string }) {
  return (
    <div className="space-y-4 p-4">
      <p role="alert" className="rounded-xl border-2 border-warn bg-warn/10 p-4 text-lg font-semibold">⚠ {text}</p>
      <Link href="/inspect/instructions" className="text-brand underline">← {back}</Link>
    </div>
  );
}

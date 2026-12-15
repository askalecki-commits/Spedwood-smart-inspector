import Link from "next/link";
import { ScanLine } from "lucide-react";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { fill } from "@/lib/field-rules";

export const metadata = { title: "Instrukcje" };

/** Published instructions for field workers (RLS returns only approved, non-archived ones to non-editors). */
export default async function FieldInstructions({ searchParams }: { searchParams: Promise<{ q?: string; asset?: string }> }) {
  const ctx = await requireContext("walks.execute");
  const t = getDict(ctx.lang);
  const f = t.field;
  const { q = "", asset } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("instructions").select("id, doc_number, title, category, workstation, assets(name)")
    .eq("org_id", ctx.org.org_id).not("published_revision_id", "is", null).neq("status", "archived").order("doc_number").limit(200);
  const assetId = asset && /^[0-9a-f-]{36}$/i.test(asset) ? asset : null;
  if (assetId) query = query.eq("asset_id", assetId);
  const term = q.trim().replace(/[%,()*]/g, " ").slice(0, 60);
  if (term) query = query.or(`doc_number.ilike.%${term}%,title.ilike.%${term}%,workstation.ilike.%${term}%`);
  const [{ data: list, error }, { data: a }] = await Promise.all([
    query,
    assetId ? supabase.from("assets").select("name").eq("id", assetId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return (
    <div className="space-y-4 p-4">
      <h1 className="text-2xl font-bold">{a ? fill(f.forAsset, { name: a.name }) : f.instructionsTitle}</h1>
      <Link href="/inspect/scan" className="flex min-h-16 items-center justify-center gap-2 rounded-xl bg-brand text-lg font-bold text-brand-contrast">
        <ScanLine className="h-6 w-6" aria-hidden /> {f.scanInstr}
      </Link>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder={f.searchInstr} type="search" className="min-h-12 flex-1 rounded-lg border border-border bg-surface px-3 text-lg" />
        <button className="min-h-12 rounded-lg border-2 border-border px-4 font-semibold">{t.common.search}</button>
      </form>
      {assetId && <Link href="/inspect/instructions" className="text-brand underline">{f.showAll}</Link>}
      {error && <p className="rounded-xl bg-nok/15 p-3 text-nok">{error.message}</p>}
      {!error && (list ?? []).length === 0 && <p className="rounded-xl border border-border p-4">{f.noInstructions}</p>}
      <ul className="space-y-2">
        {(list ?? []).map((i) => (
          <li key={i.id}>
            <Link href={`/inspect/instructions/${i.id}`} className="block rounded-2xl border-2 border-border p-4 active:bg-surface-2">
              <p className="text-sm text-muted">{i.doc_number} · {t.instr.categories[i.category as keyof typeof t.instr.categories] ?? i.category}</p>
              <p className="text-lg font-semibold">{i.title}</p>
              {(i.workstation || (i.assets as unknown as { name: string } | null)?.name) && (
                <p className="text-sm">{[i.workstation, (i.assets as unknown as { name: string } | null)?.name].filter(Boolean).join(" · ")}</p>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

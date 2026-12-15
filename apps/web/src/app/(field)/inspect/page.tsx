import Link from "next/link";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { fill, type Bundle } from "@/lib/field-rules";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Inspekcja" };

export default async function Inspect() {
  const ctx = await requireContext("walks.execute");
  const t = getDict(ctx.lang);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_walk_bundle", { p_org: ctx.org.org_id, p_hours_ahead: 24 });
  const b = data as unknown as Bundle | null;
  const walks = [...(b?.walks ?? [])].sort((x, y) => x.due_start.localeCompare(y.due_start));
  return (
    <div className="p-4">
      <h1 className="mb-1 text-2xl font-bold">{t.field.myWalks}</h1>
      <p className="mb-4 text-sm text-muted">{ctx.fullName} · {ctx.org.org_name}</p>
      {error && <p className="rounded-xl bg-nok/15 p-3 text-nok">{error.message}</p>}
      {walks.length === 0 && !error && <p className="rounded-xl border border-border p-4">{t.field.noWalks}</p>}
      <ul className="space-y-3">
        {walks.map((w) => (
          <li key={w.id}>
            <Link href={`/inspect/${w.id}`} className="block rounded-2xl border-2 border-border p-4 active:bg-surface-2"
              style={{ borderLeftColor: w.walk_type_color ?? undefined, borderLeftWidth: 8 }}>
              <p className="text-lg font-semibold">{w.title}</p>
              <p className="text-sm">{fmtDateTime(w.due_start, ctx.lang)} – {fmtDateTime(w.due_end, ctx.lang)}</p>
              <p className="text-sm text-muted">{fill(t.field.progress, { done: w.done.length, total: w.points.length })} · {t.walk.statuses[w.status as keyof typeof t.walk.statuses] ?? w.status}</p>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">{t.field.homeScreenTip}</p>
    </div>
  );
}

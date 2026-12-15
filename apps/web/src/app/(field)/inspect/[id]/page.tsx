import { notFound } from "next/navigation";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Bundle } from "@/lib/field-rules";
import { WalkRunner } from "@/components/field/walk-runner";

export const metadata = { title: "Inspekcja" };

export default async function InspectWalk({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireContext("walks.execute");
  const t = getDict(ctx.lang);
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_walk_bundle", { p_org: ctx.org.org_id, p_hours_ahead: 24 * 7 });
  const b = data as unknown as Bundle | null;
  const walk = b?.walks.find((w) => w.id === id);
  if (!b || !walk) notFound();
  const ids = new Set(walk.points.map((p) => p.control_point_id));
  const cps = Object.fromEntries(b.control_points.filter((c) => ids.has(c.id)).map((c) => [c.id, c]));
  return (
    <>
      <div className="px-4 pt-3"><h1 className="text-xl font-bold">{walk.title}</h1>{walk.note && <p className="text-sm">{walk.note}</p>}</div>
      <WalkRunner walk={walk} cps={cps} orgId={ctx.org.org_id} t={{ field: t.field, common: t.common, walk: t.walk }} />
    </>
  );
}

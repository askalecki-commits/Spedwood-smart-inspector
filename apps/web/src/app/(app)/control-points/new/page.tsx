import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { lookups } from "@/lib/lookups";
import { PageHeader } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { ControlPointForm } from "../cp-form";
import { nextCode } from "../actions";

export default async function NewCP({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext("control_points.manage");
  const t = getDict(ctx.lang);
  const [lk, code] = await Promise.all([lookups(ctx.org.org_id), nextCode(ctx.org.org_id)]);
  return (
    <>
      <PageHeader title={t.cp.new} subtitle={t.qr.help} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText={t.common.saved} /></div>
      <ControlPointForm t={t} lk={lk} orgId={ctx.org.org_id} urls={{}} cp={{ code, name: "", expected_duration_seconds: 120 }} />
    </>
  );
}

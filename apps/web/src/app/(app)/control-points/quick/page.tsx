import Link from "next/link";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { fill } from "@/lib/field-rules";
import { Button, Card, Field, Input, LinkButton, Notice, PageHeader, Select, Textarea } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { quickAddControlPoints } from "../actions";
import { installHseFirePack } from "../../settings/actions";
import { RouteSelect } from "./route-select";

export const metadata = { title: "Szybkie dodawanie punktów" };

export default async function QuickAdd({ searchParams }: {
  searchParams: Promise<{ error?: string; added?: string; tpl?: string; route?: string }>;
}) {
  const ctx = await requireContext("control_points.manage");
  const t = getDict(ctx.lang);
  const s = t.starter;
  const sp = await searchParams;
  const supabase = await createClient();
  const org = ctx.org.org_id;
  const [{ data: tpls }, { data: routes }, { data: pack }] = await Promise.all([
    supabase.from("checklist_templates").select("id, name, code_prefix").eq("org_id", org).eq("active", true).order("name"),
    supabase.from("walk_templates").select("id, name").eq("org_id", org).eq("active", true).order("name"),
    supabase.from("instructions").select("id, status").eq("org_id", org).in("doc_number",
      ["OB-BHP-00", "BHP-GAS", "BHP-HYD", "BHP-EWA", "BHP-ROZ", "BHP-APT", "BHP-MAS", "PPOZ-PYL", "BHP-KOM", "BHP-REG", "PPOZ-LPG", "BHP-WOZ"]),
  ]);
  const types = [...(tpls ?? [])].sort((a, b) => Number(!a.code_prefix) - Number(!b.code_prefix) || a.name.localeCompare(b.name));
  const hasPack = (pack ?? []).length > 0;
  const unapproved = (pack ?? []).filter((i) => i.status !== "approved").length;
  const hseRoute = routes?.find((r) => r.name === "Obchód BHP i ppoż")?.id ?? "";
  const forkliftRoute = routes?.find((r) => r.name === "Codzienna obsługa wózka widłowego")?.id;
  // pack point types go to their pack's route (forklifts are checked by their operator, not on the BHP walk)
  const byTemplate: Record<string, string> = Object.fromEntries((tpls ?? []).filter((x) => x.code_prefix)
    .map((x) => [x.id, x.code_prefix === "WOZ" && forkliftRoute ? forkliftRoute : hseRoute]));
  const defRoute = sp.route ?? (sp.tpl && byTemplate[sp.tpl] !== undefined ? byTemplate[sp.tpl] : hseRoute);

  return (
    <>
      <PageHeader title={s.quick} actions={<LinkButton variant="secondary" href="/control-points">← {t.cp.title}</LinkButton>} />
      <div className="space-y-4">
        <FormMessage sp={{ error: sp.error }} okText={t.common.saved} />
        {sp.added && (
          <Notice tone="ok">
            {fill(s.added, { n: sp.added })}{" "}
            <Link className="font-semibold underline" href={`/qr?type=control_point&unprinted=1`}>{s.printQr} →</Link>
          </Notice>
        )}
        {hasPack && unapproved > 0 && <Notice tone="warn">{s.approveHint} <Link className="font-semibold underline" href="/instructions">{t.nav.instructions} →</Link></Notice>}
        {!hasPack && can(ctx, "checklists.manage") && (
          <Card title={s.install}>
            <p className="mb-3 text-sm">{s.installHelp}</p>
            <form action={installHseFirePack}><Button type="submit">{s.install}</Button></form>
          </Card>
        )}
        <Card>
          <p className="mb-3 text-sm text-muted">{s.quickHelp}</p>
          <form action={quickAddControlPoints} className="grid gap-3 md:grid-cols-2">
            <Field label={s.type}>
              <Select name="template_id" required defaultValue={sp.tpl ?? ""}>
                <option value="" disabled>—</option>
                {types.map((x) => <option key={x.id} value={x.id}>{x.code_prefix ? `${x.code_prefix} · ` : ""}{x.name}</option>)}
              </Select>
            </Field>
            <Field label={s.location}><Input name="location" maxLength={200} /></Field>
            <Field label={s.names} className="md:col-span-2">
              <Textarea name="names" rows={8} required placeholder={"np. Gaśnica przy bramie 1\nnp. Gaśnica przy biurze mistrza"} />
            </Field>
            {can(ctx, "walks.manage") && (
              <Field label={s.route}>
                <RouteSelect routes={routes ?? []} byTemplate={byTemplate} initial={defRoute} noRoute={s.noRoute} />
              </Field>
            )}
            <div className="flex items-end"><Button type="submit">{s.add}</Button></div>
          </form>
        </Card>
      </div>
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Card, Checkbox, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { saveWalkTemplate } from "../actions";
import { PointsEditor } from "./points-editor";

export default async function WalkTemplate({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext("walks.manage");
  const t = getDict(ctx.lang);
  const { id } = await params;
  const supabase = await createClient();
  const { data: w } = await supabase.from("walk_templates").select("*").eq("id", id).eq("org_id", ctx.org.org_id).maybeSingle();
  if (!w) notFound();
  const [{ data: types }, { data: pts }, { data: cps }] = await Promise.all([
    supabase.from("walk_types").select("id, name").eq("org_id", ctx.org.org_id).order("name"),
    supabase.from("walk_template_points").select("control_point_id, required").eq("template_id", id).order("position"),
    supabase.from("control_points").select("id, code, name, expected_duration_seconds").eq("org_id", ctx.org.org_id).eq("active", true).order("code"),
  ]);
  return (
    <>
      <PageHeader title={w.name} actions={<Link className="underline" href="/walk-templates">{t.common.back}</Link>} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText={t.common.saved} /></div>
      <form action={saveWalkTemplate} className="space-y-4">
        <input type="hidden" name="id" value={id} />
        <Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t.common.name}><Input name="name" defaultValue={w.name} required /></Field>
            <Field label={t.templates.type}><Select name="walk_type_id" defaultValue={w.walk_type_id}>{(types ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label={t.templates.minDuration}><Input type="number" min={0} name="min_duration_seconds" defaultValue={w.min_duration_seconds ?? ""} /></Field>
            <div><Checkbox name="enforce_order" label={t.templates.enforceOrder} defaultChecked={w.enforce_order} /><Checkbox name="active" label={t.common.active} defaultChecked={w.active} /></div>
          </div>
          <Field className="mt-4" label={t.common.description}><Textarea name="description" defaultValue={w.description ?? ""} /></Field>
        </Card>
        <PointsEditor all={(cps ?? []).map((c) => ({ id: c.id, label: `${c.code} – ${c.name}`, seconds: c.expected_duration_seconds }))}
          initial={(pts ?? []).map((p) => ({ control_point_id: p.control_point_id, required: p.required }))}
          labels={{ add: t.templates.addPoint, help: t.templates.pointsHelp, required: t.common.required, remove: t.common.remove, save: t.common.save, points: t.walk.points }} />
      </form>
    </>
  );
}

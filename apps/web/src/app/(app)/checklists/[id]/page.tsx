import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Card, Checkbox, Field, Input, Notice, PageHeader, Textarea } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { saveTemplate } from "../actions";
import { aiAvailable } from "@/lib/ai";
import { AiForm } from "@/components/ai/ai-forms";
import { aiDraftChecklist } from "../../ai-actions";
import { fill } from "@/lib/field-rules";
import { Badge } from "@/components/ui";
import { ItemsEditor, type EditorItem } from "./items-editor";

export default async function ChecklistDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string; n?: string }> }) {
  const ctx = await requireContext("checklists.manage");
  const t = getDict(ctx.lang);
  const { id } = await params;
  const supabase = await createClient();
  const sp = await searchParams;
  const { data: tpl } = await supabase.from("checklist_templates").select("*").eq("id", id).eq("org_id", ctx.org.org_id).maybeSingle();
  if (!tpl) notFound();
  const { data: items } = await supabase.from("checklist_items").select("*").eq("template_id", id).order("position");
  const initial: EditorItem[] = (items ?? []).map((i) => ({
    id: i.id, question: i.question, help_text: i.help_text, item_type: i.item_type, required: i.required,
    options: (i.options as string[]) ?? [], unit: i.unit, min_value: i.min_value, max_value: i.max_value, weight: i.weight,
    condition: i.condition as EditorItem["condition"], in_random_pool: i.in_random_pool, photo_on_fail: i.photo_on_fail,
  }));
  return (
    <>
      <PageHeader title={<>{tpl.name} {tpl.ai_generated && <Badge tone="info">{t.ai.aiBadge}</Badge>}</>} subtitle={`v${tpl.version}`} actions={<Link className="underline" href="/checklists">{t.common.back}</Link>} />
      <div className="mb-4 space-y-2"><FormMessage sp={sp} okText={sp.ok === "ai" ? fill(t.ai.checklistAdded, { n: sp.n ?? "0" }) : t.common.saved} /><Notice>{t.checklist.standardsNote}</Notice></div>
      {aiAvailable() && (
        <Card title={`✨ ${t.ai.title}`} className="mb-4">
          <AiForm action={aiDraftChecklist} label={t.ai.draftChecklist} working={t.ai.working}>
            <input type="hidden" name="id" value={id} />
            <div className="grid gap-3 md:grid-cols-[1fr_160px]">
              <Field label={t.ai.checklistPrompt}><Textarea name="description" rows={2} maxLength={3000} defaultValue={tpl.description ?? ""} required /></Field>
              <Field label={t.ai.count}><Input type="number" name="count" min={3} max={20} defaultValue={8} /></Field>
            </div>
          </AiForm>
          <p className="mt-2 text-xs text-muted">{t.ai.humanReview}</p>
        </Card>
      )}
      <form action={saveTemplate} className="space-y-4">
        <input type="hidden" name="id" value={id} />
        <Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t.common.name}><Input name="name" defaultValue={tpl.name} required /></Field>
            <Field label={t.checklist.standards}><Input name="standards" defaultValue={tpl.standards.join(", ")} /></Field>
            <Field label={t.checklist.randomDraw}><Input type="number" min={0} max={20} name="random_pool_draw" defaultValue={tpl.random_pool_draw} /></Field>
            <Checkbox name="active" label={t.common.active} defaultChecked={tpl.active} />
          </div>
          <Field className="mt-4" label={t.common.description}><Textarea name="description" defaultValue={tpl.description ?? ""} /></Field>
        </Card>
        <ItemsEditor initial={initial} labels={{ ...t.checklist, save: t.common.save, remove: t.common.remove, required: t.common.required }} />
      </form>
    </>
  );
}

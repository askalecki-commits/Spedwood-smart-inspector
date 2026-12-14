import { Button, Card, Checkbox, Field, Input, Select, Textarea } from "@/components/ui";
import { PhotoUpload } from "@/components/photo-upload";
import type { Dict } from "@/lib/i18n";
import type { Lookups } from "@/lib/lookups";
import { saveControlPoint } from "./actions";

type CP = {
  id?: string; code: string; name: string; description?: string | null; location_id?: string | null; department_id?: string | null;
  asset_id?: string | null; instruction_id?: string | null; checklist_template_id?: string | null; responsible_user_id?: string | null;
  inspection_scope?: string[]; place_photo_path?: string | null; reference_photo_path?: string | null; frequency_note?: string | null;
  expected_duration_seconds: number; require_photo?: boolean; require_photo_on_nok?: boolean; require_comment_on_nok?: boolean; active?: boolean;
};

export function ControlPointForm({ t, lk, cp, orgId, urls, readOnly }: { t: Dict; lk: Lookups; cp: CP; orgId: string; urls: Record<string, string>; readOnly?: boolean }) {
  const opt = (rows: { id: string; label: string }[], name: keyof CP, label: string) => (
    <Field label={label}>
      <Select name={name} defaultValue={(cp[name] as string) ?? ""} disabled={readOnly}>
        <option value="">—</option>
        {rows.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
      </Select>
    </Field>
  );
  return (
    <form action={saveControlPoint} className="space-y-4">
      {cp.id && <input type="hidden" name="id" value={cp.id} />}
      <fieldset disabled={readOnly} className="space-y-4">
        <Card title={t.common.details}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t.common.code}><Input name="code" defaultValue={cp.code} required /></Field>
            <Field label={t.common.name}><Input name="name" defaultValue={cp.name} required /></Field>
            {opt(lk.locations.map((l) => ({ id: l.id, label: `${l.code} – ${l.name}` })), "location_id", t.common.location)}
            {opt(lk.departments.map((d) => ({ id: d.id, label: d.name })), "department_id", t.common.department)}
            {opt(lk.assets.map((a) => ({ id: a.id, label: `${a.inventory_no} – ${a.name}` })), "asset_id", t.common.asset)}
            {opt(lk.members.map((m) => ({ id: m.id, label: m.name })), "responsible_user_id", t.common.responsible)}
            {opt(lk.checklists.map((c) => ({ id: c.id, label: c.name })), "checklist_template_id", t.cp.checklist)}
            {opt(lk.instructions.map((i) => ({ id: i.id, label: `${i.doc_number} – ${i.title}` })), "instruction_id", t.cp.instruction)}
            <Field label={t.cp.frequency}><Input name="frequency_note" defaultValue={cp.frequency_note ?? ""} /></Field>
            <Field label={t.cp.expectedDuration}><Input type="number" min={5} name="expected_duration_seconds" defaultValue={cp.expected_duration_seconds} required /></Field>
          </div>
          <Field className="mt-4" label={t.cp.scope}><Input name="inspection_scope" defaultValue={(cp.inspection_scope ?? []).join(", ")} /></Field>
          <Field className="mt-4" label={t.common.description}><Textarea name="description" defaultValue={cp.description ?? ""} /></Field>
        </Card>
        <Card title={t.common.photos}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t.cp.placePhoto}><PhotoUpload orgId={orgId} folder="control-points" name="place_photo_path" initial={cp.place_photo_path} initialUrl={urls} label={t.common.upload} /></Field>
            <Field label={t.cp.referencePhoto}><PhotoUpload orgId={orgId} folder="control-points" name="reference_photo_path" initial={cp.reference_photo_path} initialUrl={urls} label={t.common.upload} /></Field>
          </div>
        </Card>
        <Card title={t.walk.flags}>
          <Checkbox name="require_photo" label={t.cp.requirePhoto} defaultChecked={cp.require_photo} />
          <Checkbox name="require_photo_on_nok" label={t.cp.requirePhotoNok} defaultChecked={cp.require_photo_on_nok ?? true} />
          <Checkbox name="require_comment_on_nok" label={t.cp.requireCommentNok} defaultChecked={cp.require_comment_on_nok ?? true} />
          <Checkbox name="active" label={t.common.active} defaultChecked={cp.active ?? true} />
        </Card>
        {!readOnly && <Button type="submit">{t.common.save}</Button>}
      </fieldset>
    </form>
  );
}

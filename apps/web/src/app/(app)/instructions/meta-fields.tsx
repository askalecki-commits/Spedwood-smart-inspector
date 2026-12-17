import { Field, Input, Select } from "@/components/ui";
import type { Dict } from "@/lib/i18n";
import { LANGUAGES, LANGUAGE_NAMES } from "@/lib/i18n";
import type { Lookups } from "@/lib/lookups";
import { INSTRUCTION_CATEGORIES } from "@/lib/types";
import { DocNumberInput } from "./doc-number-input";

type M = { doc_number?: string; title?: string; category?: string; department_id?: string | null; asset_id?: string | null; location_id?: string | null;
  workstation?: string | null; responsible_user_id?: string | null; language?: string };
export function MetaFields({ t, lk, m, existingDocs }: { t: Dict; lk: Lookups; m: M; existingDocs?: string[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Field label={t.instr.docNumber} hint={existingDocs ? t.instr.docNumberHint : undefined}>
        {existingDocs ? <DocNumberInput existing={existingDocs} initialCategory={m.category ?? "workstation"} /> : <Input name="doc_number" defaultValue={m.doc_number} required />}
      </Field>
      <Field label={t.common.name} className="md:col-span-2"><Input name="title" defaultValue={m.title} required minLength={3} /></Field>
      <Field label={t.instr.category}><Select name="category" defaultValue={m.category ?? "workstation"}>{INSTRUCTION_CATEGORIES.map((c) => <option key={c} value={c}>{t.instr.categories[c]}</option>)}</Select></Field>
      <Field label={t.common.department}><Select name="department_id" defaultValue={m.department_id ?? ""}><option value="">—</option>{lk.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
      <Field label={t.instr.workstation}><Input name="workstation" defaultValue={m.workstation ?? ""} /></Field>
      <Field label={t.common.asset}><Select name="asset_id" defaultValue={m.asset_id ?? ""}><option value="">—</option>{lk.assets.map((a) => <option key={a.id} value={a.id}>{a.inventory_no} – {a.name}</option>)}</Select></Field>
      <Field label={t.common.location}><Select name="location_id" defaultValue={m.location_id ?? ""}><option value="">—</option>{lk.locations.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
      <Field label={t.common.responsible}><Select name="responsible_user_id" defaultValue={m.responsible_user_id ?? ""}><option value="">—</option>{lk.members.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
      <Field label={t.common.language}><Select name="language" defaultValue={m.language ?? "pl"}>{LANGUAGES.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l]}</option>)}</Select></Field>
    </div>
  );
}

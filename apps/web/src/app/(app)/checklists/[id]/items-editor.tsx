"use client";
import { useState } from "react";
import type { Dict } from "@/lib/i18n";
import { ITEM_TYPES, type ItemType } from "@/lib/types";
import { Button, Checkbox, Field, Input, Select } from "@/components/ui";

export type EditorItem = {
  id?: string; key?: string; question: string; help_text: string | null; item_type: ItemType; required: boolean; options: string[];
  unit: string | null; min_value: number | null; max_value: number | null; weight: number;
  condition: { item_id: string; equals: string | number | boolean } | null; in_random_pool: boolean; photo_on_fail: boolean;
};
type Labels = Dict["checklist"] & { save: string; remove: string; required: string };
const numeric: ItemType[] = ["number", "temperature", "pressure", "dimension", "rating"];

export function ItemsEditor({ initial, labels: l }: { initial: EditorItem[]; labels: Labels }) {
  const [items, setItems] = useState<EditorItem[]>(initial.map((i) => ({ ...i, key: i.id ?? crypto.randomUUID() })));
  const upd = (k: string, patch: Partial<EditorItem>) => setItems((xs) => xs.map((x) => (x.key === k ? { ...x, ...patch } : x)));
  const move = (idx: number, d: number) => setItems((xs) => { const c = [...xs]; const [m] = c.splice(idx, 1); c.splice(Math.max(0, Math.min(c.length, idx + d)), 0, m); return c; });
  const num = (v: string) => (v === "" ? null : Number(v));
  const payload = JSON.stringify(items.map(({ key: _k, ...rest }) => rest));
  return (
    <div className="space-y-3">
      <input type="hidden" name="items" value={payload} />
      <h2 className="text-lg font-bold">{l.items}</h2>
      {items.map((it, idx) => (
        <div key={it.key} className="rounded-xl border border-border bg-surface p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono text-sm text-muted">#{idx + 1}</span>
            <div className="flex gap-1">
              <button type="button" className="h-11 w-11 rounded border border-border" onClick={() => move(idx, -1)} aria-label="up">↑</button>
              <button type="button" className="h-11 w-11 rounded border border-border" onClick={() => move(idx, 1)} aria-label="down">↓</button>
              <button type="button" className="h-11 rounded border border-nok px-3 text-nok" onClick={() => setItems((xs) => xs.filter((x) => x.key !== it.key))}>{l.remove}</button>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label={l.question} className="md:col-span-2"><Input value={it.question} onChange={(e) => upd(it.key!, { question: e.target.value })} required /></Field>
            <Field label={l.type}>
              <Select value={it.item_type} onChange={(e) => upd(it.key!, { item_type: e.target.value as ItemType })}>
                {ITEM_TYPES.map((x) => <option key={x} value={x}>{l.types[x]}</option>)}
              </Select>
            </Field>
            <Field label={l.help}><Input value={it.help_text ?? ""} onChange={(e) => upd(it.key!, { help_text: e.target.value || null })} /></Field>
            {numeric.includes(it.item_type) && (<>
              <Field label={l.unit}><Input value={it.unit ?? ""} onChange={(e) => upd(it.key!, { unit: e.target.value || null })} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label={l.min}><Input type="number" step="any" value={it.min_value ?? ""} onChange={(e) => upd(it.key!, { min_value: num(e.target.value) })} /></Field>
                <Field label={l.max}><Input type="number" step="any" value={it.max_value ?? ""} onChange={(e) => upd(it.key!, { max_value: num(e.target.value) })} /></Field>
              </div>
            </>)}
            {(it.item_type === "single_choice" || it.item_type === "multi_choice") && (
              <Field label={l.options} className="md:col-span-2"><Input defaultValue={it.options.join(", ")} onBlur={(e) => upd(it.key!, { options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} /></Field>
            )}
            <Field label={l.weight}><Input type="number" min={0} step="any" value={it.weight} onChange={(e) => upd(it.key!, { weight: Number(e.target.value) || 0 })} /></Field>
            <Field label={l.condition}>
              <div className="flex gap-2">
                <Select value={it.condition?.item_id ?? ""} onChange={(e) => upd(it.key!, { condition: e.target.value ? { item_id: e.target.value, equals: it.condition?.equals ?? "nok" } : null })}>
                  <option value="">—</option>
                  {items.filter((o) => o.id && o.key !== it.key).map((o) => <option key={o.id} value={o.id}>{o.question.slice(0, 40)}</option>)}
                </Select>
                {it.condition && <Input className="max-w-28" value={String(it.condition.equals)} onChange={(e) => {
                  const v = e.target.value; const parsed = v === "true" ? true : v === "false" ? false : v;
                  upd(it.key!, { condition: { item_id: it.condition!.item_id, equals: parsed } });
                }} />}
              </div>
            </Field>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-6">
            <Checkbox label={l.required === undefined ? "" : l.required} checked={it.required} onChange={(e) => upd(it.key!, { required: e.target.checked })} />
            <Checkbox label={l.pool} checked={it.in_random_pool} onChange={(e) => upd(it.key!, { in_random_pool: e.target.checked })} />
            <Checkbox label={l.photoOnFail} checked={it.photo_on_fail} onChange={(e) => upd(it.key!, { photo_on_fail: e.target.checked })} />
          </div>
        </div>
      ))}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={() => setItems((xs) => [...xs, { key: crypto.randomUUID(), question: "", help_text: null, item_type: "ok_nok", required: true, options: [], unit: null, min_value: null, max_value: null, weight: 1, condition: null, in_random_pool: false, photo_on_fail: false }])}>+ {l.addItem}</Button>
        <Button type="submit">{l.save}</Button>
      </div>
    </div>
  );
}

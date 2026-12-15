"use client";
import { useState } from "react";
import type { InstructionContent } from "@/lib/instruction";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { MediaList } from "./media-list";

type L = { purpose: string; ppe: string; hazards: string; warnings: string; steps: string; addStep: string; stepTitle: string; stepDescription: string;
  warning: string; goodExample: string; badExample: string; videos: string; remove: string; upload: string };

export function ContentEditor({ initial, orgId, urls, l }: { initial: InstructionContent; orgId: string; urls: Record<string, string>; l: L }) {
  const [c, setC] = useState<InstructionContent>(initial);
  const set = (patch: Partial<InstructionContent>) => setC((x) => ({ ...x, ...patch }));
  const step = (i: number, patch: Partial<InstructionContent["steps"][number]>) => set({ steps: c.steps.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: number) => { const s = [...c.steps]; const [m] = s.splice(i, 1); s.splice(Math.max(0, Math.min(s.length, i + d)), 0, m); set({ steps: s }); };
  return (
    <div className="space-y-4">
      <input type="hidden" name="content" value={JSON.stringify(c)} />
      <Field label={l.purpose}><Textarea value={c.purpose} onChange={(e) => set({ purpose: e.target.value })} /></Field>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label={l.ppe}><Textarea defaultValue={c.ppe.join(", ")} onBlur={(e) => set({ ppe: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} /></Field>
        <Field label={l.hazards}>
          <Textarea defaultValue={c.hazards.map((h) => `${h.severity === "high" ? "!! " : h.severity === "low" ? "· " : ""}${h.text}`).join("\n")}
            onBlur={(e) => set({ hazards: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean).map((s) => s.startsWith("!!") ? { text: s.slice(2).trim(), severity: "high" as const } : s.startsWith("·") ? { text: s.slice(1).trim(), severity: "low" as const } : { text: s, severity: "medium" as const }) })} />
          <span className="text-xs text-muted">!! = high · · = low</span>
        </Field>
        <Field label={l.warnings}><Textarea defaultValue={c.warnings.join("\n")} onBlur={(e) => set({ warnings: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })} /></Field>
      </div>
      <h3 className="text-lg font-bold">{l.steps}</h3>
      {c.steps.map((s, i) => (
        <div key={s.id} className="rounded-xl border border-border bg-surface-2 p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-lg font-bold text-brand-contrast">{i + 1}</span>
            <Input value={s.title} placeholder={l.stepTitle} onChange={(e) => step(i, { title: e.target.value })} />
            <button type="button" className="h-11 w-11 shrink-0 rounded border border-border" onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="h-11 w-11 shrink-0 rounded border border-border" onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="h-11 shrink-0 rounded border border-nok px-3 text-nok" onClick={() => set({ steps: c.steps.filter((_, k) => k !== i) })}>{l.remove}</button>
          </div>
          <Field label={l.stepDescription}><Textarea value={s.description} onChange={(e) => step(i, { description: e.target.value })} /></Field>
          <Field label={`⚠ ${l.warning}`} className="mt-2"><Input value={s.warning ?? ""} onChange={(e) => step(i, { warning: e.target.value || null })} /></Field>
          <div className="mt-2"><MediaList orgId={orgId} urls={urls} media={s.media} onChange={(m) => step(i, { media: m })} label={l.upload} /></div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {(["good_example", "bad_example"] as const).map((k) => (
              <div key={k} className={`rounded-lg border-2 p-3 ${k === "good_example" ? "border-ok/60" : "border-nok/60"}`}>
                <div className="mb-1 font-semibold">{k === "good_example" ? `✓ ${l.goodExample}` : `✗ ${l.badExample}`}</div>
                <Input value={s[k]?.text ?? ""} onChange={(e) => step(i, { [k]: { text: e.target.value, media: s[k]?.media ?? [] } })} />
                <div className="mt-2"><MediaList orgId={orgId} urls={urls} media={s[k]?.media ?? []} onChange={(m) => step(i, { [k]: { text: s[k]?.text ?? "", media: m } })} label={l.upload} /></div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <Button type="button" variant="secondary" onClick={() => set({ steps: [...c.steps, { id: crypto.randomUUID().slice(0, 8), title: "", description: "", media: [], warning: null, good_example: null, bad_example: null }] })}>+ {l.addStep}</Button>
      <h3 className="text-lg font-bold">{l.videos}</h3>
      <MediaList orgId={orgId} urls={urls} accept="video/*" media={c.videos.filter((v) => v.path).map((v) => ({ path: v.path!, type: "video" as const, caption: v.caption }))}
        onChange={(m) => set({ videos: [...c.videos.filter((v) => !v.path), ...m.map((x) => ({ path: x.path, caption: x.caption }))] })} label={l.upload} />
      <Field label="URL"><Input defaultValue={c.videos.filter((v) => v.url).map((v) => v.url).join(" ")}
        onBlur={(e) => set({ videos: [...c.videos.filter((v) => v.path), ...e.target.value.split(/\s+/).filter((u) => /^https:\/\//.test(u)).map((url) => ({ url }))] })} /></Field>
    </div>
  );
}

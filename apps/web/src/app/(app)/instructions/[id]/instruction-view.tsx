import type { Dict } from "@/lib/i18n";
import type { InstructionContent } from "@/lib/instruction";
import { Card } from "@/components/ui";

/* eslint-disable @next/next/no-img-element */
export function InstructionView({ c, urls, t }: { c: InstructionContent; urls: Record<string, string>; t: Dict }) {
  return (
    <div className="space-y-4">
      {c.purpose && <Card title={t.instr.purpose}><p className="whitespace-pre-wrap">{c.purpose}</p></Card>}
      <div className="grid gap-4 md:grid-cols-2">
        {c.ppe.length > 0 && <Card title={`🦺 ${t.instr.ppe.replace(/\s*\(.*\)/, "")}`}><ul className="list-disc pl-5">{c.ppe.map((p) => <li key={p}>{p}</li>)}</ul></Card>}
        {c.hazards.length > 0 && <Card title={`⚠ ${t.instr.hazards.replace(/\s*\(.*\)/, "")}`} className="border-nok/50">
          <ul className="space-y-1">{c.hazards.map((h, i) => <li key={i} className={h.severity === "high" ? "font-bold text-nok" : ""}>{h.text}</li>)}</ul></Card>}
      </div>
      {c.warnings.map((w, i) => <div key={i} className="rounded-lg border-2 border-warn bg-warn/10 p-3 font-semibold">⚠ {w}</div>)}
      <ol className="space-y-4">
        {c.steps.map((s, i) => (
          <li key={s.id} className="rounded-xl border border-border bg-surface p-4">
            <div className="mb-2 flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-brand-contrast">{i + 1}</span><h3 className="text-xl font-bold">{s.title}</h3></div>
            <p className="whitespace-pre-wrap text-lg">{s.description}</p>
            {s.warning && <p className="mt-2 rounded-md bg-nok/10 p-2 font-semibold text-nok">⚠ {s.warning}</p>}
            {s.media.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{s.media.map((m) => urls[m.path] && (m.type === "video"
              ? <video key={m.path} src={urls[m.path]} controls className="max-h-64 rounded-lg" />
              : <a key={m.path} href={urls[m.path]} target="_blank"><img src={urls[m.path]} alt={m.caption ?? ""} className="max-h-64 rounded-lg border border-border" /></a>))}</div>}
            {(s.good_example?.text || s.bad_example?.text || s.good_example?.media.length || s.bad_example?.media.length) ? (
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {(["good_example", "bad_example"] as const).map((k) => s[k] && (s[k]!.text || s[k]!.media.length > 0) && (
                  <div key={k} className={`rounded-lg border-2 p-3 ${k === "good_example" ? "border-ok" : "border-nok"}`}>
                    <div className={`font-bold ${k === "good_example" ? "text-ok" : "text-nok"}`}>{k === "good_example" ? `✓ ${t.instr.goodExample}` : `✗ ${t.instr.badExample}`}</div>
                    <p>{s[k]!.text}</p>
                    <div className="mt-2 flex flex-wrap gap-2">{s[k]!.media.map((m) => urls[m.path] && <img key={m.path} src={urls[m.path]} alt="" className="max-h-40 rounded" />)}</div>
                  </div>
                ))}
              </div>
            ) : null}
          </li>
        ))}
      </ol>
      {c.videos.length > 0 && <Card title={t.instr.videos.replace(/\s*\(.*\)/, "")}>
        <div className="space-y-2">{c.videos.map((v, i) => v.path && urls[v.path] ? <video key={i} src={urls[v.path]} controls className="max-h-80 rounded-lg" />
          : v.url ? <a key={i} className="block text-brand underline" href={v.url} target="_blank" rel="noopener noreferrer">{v.caption ?? v.url}</a> : null)}</div>
      </Card>}
    </div>
  );
}

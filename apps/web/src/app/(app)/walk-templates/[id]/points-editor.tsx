"use client";
import { useState } from "react";
import { Button, Select } from "@/components/ui";

type P = { control_point_id: string; required: boolean };
export function PointsEditor({ all, initial, labels }: { all: { id: string; label: string; seconds: number }[]; initial: P[];
  labels: { add: string; help: string; required: string; remove: string; save: string; points: string } }) {
  const [pts, setPts] = useState<P[]>(initial);
  const [pick, setPick] = useState("");
  const byId = new Map(all.map((a) => [a.id, a]));
  const move = (i: number, d: number) => setPts((xs) => { const c = [...xs]; const [m] = c.splice(i, 1); c.splice(Math.max(0, Math.min(c.length, i + d)), 0, m); return c; });
  const total = pts.reduce((s, p) => s + (byId.get(p.control_point_id)?.seconds ?? 0), 0);
  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
      <input type="hidden" name="points" value={JSON.stringify(pts)} />
      <h2 className="text-lg font-bold">{labels.points} ({pts.length}) · ~{Math.round(total / 60)} min</h2>
      <p className="text-sm text-muted">{labels.help}</p>
      <ol className="space-y-2">
        {pts.map((p, i) => (
          <li key={p.control_point_id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-2">
            <span className="w-8 text-center font-mono font-bold">{i + 1}</span>
            <span className="flex-1">{byId.get(p.control_point_id)?.label ?? p.control_point_id}</span>
            <label className="flex items-center gap-2"><input type="checkbox" className="h-6 w-6" checked={p.required} onChange={(e) => setPts((xs) => xs.map((x, k) => k === i ? { ...x, required: e.target.checked } : x))} />{labels.required}</label>
            <button type="button" className="h-11 w-11 rounded border border-border" onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="h-11 w-11 rounded border border-border" onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="h-11 rounded border border-nok px-3 text-nok" onClick={() => setPts((xs) => xs.filter((_, k) => k !== i))}>{labels.remove}</button>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Select value={pick} onChange={(e) => setPick(e.target.value)} className="max-w-md">
          <option value="">—</option>
          {all.filter((a) => !pts.some((p) => p.control_point_id === a.id)).map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </Select>
        <Button type="button" variant="secondary" disabled={!pick} onClick={() => { setPts((xs) => [...xs, { control_point_id: pick, required: true }]); setPick(""); }}>+ {labels.add}</Button>
        <Button type="submit">{labels.save}</Button>
      </div>
    </div>
  );
}

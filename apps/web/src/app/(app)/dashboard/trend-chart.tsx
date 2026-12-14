"use client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Completed vs missed walks per day. Status colors carry state; legend + tooltip give labels (never color alone). */
export function TrendChart({ data, labels }: { data: { day: string; planned: number; completed: number; missed: number }[]; labels: Record<"completed" | "missed" | "planned", string> }) {
  if (!data.length) return <p className="text-muted">—</p>;
  return (
    <div className="h-64 w-full" role="img" aria-label={`${labels.completed} / ${labels.missed}`}>
      <ResponsiveContainer>
        <BarChart data={data} barGap={2} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
          <XAxis dataKey="day" tick={{ fill: "var(--muted)", fontSize: 12 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--muted)", fontSize: 12 }} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }} cursor={{ fill: "var(--surface-2)" }} />
          <Legend wrapperStyle={{ color: "var(--text)" }} />
          <Bar dataKey="planned" name={labels.planned} fill="var(--idle)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="completed" name={labels.completed} fill="var(--ok)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="missed" name={labels.missed} fill="var(--nok)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

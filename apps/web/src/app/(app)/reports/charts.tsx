"use client";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const tip = { contentStyle: { background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }, cursor: { fill: "var(--surface-2)" } };
const tick = { fill: "var(--muted)", fontSize: 12 };

/** Pareto of nonconformities: one series, one hue, sorted descending; the cumulative share is in the table next to it (no second axis). */
export function ParetoChart({ data, label }: { data: { label: string; nok: number }[]; label: string }) {
  if (!data.length) return null;
  return (
    <div className="w-full" style={{ height: Math.max(160, data.length * 34 + 30) }} role="img" aria-label={label}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }} barCategoryGap={4}>
          <CartesianGrid horizontal={false} stroke="var(--border)" strokeOpacity={0.6} />
          <XAxis type="number" allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="label" width={170} tick={tick} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
          <Tooltip {...tip} />
          <Bar dataKey="nok" name={label} fill="var(--nok)" radius={[0, 4, 4, 0]} label={{ position: "right", fill: "var(--text)", fontSize: 12 }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Weekly NOK share (%) – one measure, one axis; the number of checks is in the tooltip and the table. */
export function WeeklyChart({ data, label, checksLabel }: { data: { week: string; rate: number | null; results: number }[]; label: string; checksLabel: string }) {
  if (!data.length) return null;
  return (
    <div className="h-56 w-full" role="img" aria-label={label}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
          <XAxis dataKey="week" tick={tick} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
          <YAxis unit="%" tick={tick} tickLine={false} axisLine={false} domain={[0, "auto"]} />
          <Tooltip {...tip} formatter={(v, _n, item) => [`${v}% (${checksLabel}: ${(item.payload as { results: number }).results})`, label]} />
          <Line type="monotone" dataKey="rate" name={label} stroke="var(--brand)" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

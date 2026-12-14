import clsx from "clsx";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";
const btn: Record<Variant, string> = {
  primary: "bg-brand text-brand-contrast hover:bg-brand-strong",
  secondary: "bg-surface-2 text-text border border-border hover:border-brand",
  danger: "bg-nok text-white hover:opacity-90",
  ghost: "text-text hover:bg-surface-2",
};
const btnBase = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-base font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed";

export function Button({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={clsx(btnBase, btn[variant], className)} {...p} />;
}
export function LinkButton({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={clsx(btnBase, btn[variant], className)} {...p} />;
}
export function Card({ className, title, actions, children }: { className?: string; title?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className={clsx("rounded-xl border border-border bg-surface p-4 shadow-sm", className)}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
const tone = { ok: "bg-ok/15 text-ok border-ok/40", warn: "bg-warn/15 text-warn border-warn/40", nok: "bg-nok/15 text-nok border-nok/40",
  info: "bg-info/15 text-info border-info/40", idle: "bg-idle/15 text-idle border-idle/40", brand: "bg-brand/15 text-brand border-brand/40" };
export type Tone = keyof typeof tone;
export function Badge({ tone: t = "idle", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={clsx("inline-flex items-center rounded-md border px-2 py-0.5 text-sm font-semibold whitespace-nowrap", tone[t], className)}>{children}</span>;
}
export function DemoBadge() {
  return <Badge tone="brand">DEMO</Badge>;
}
const field = "w-full min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base text-text placeholder:text-muted focus:border-brand focus:outline-none";
export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={clsx(field, className)} {...p} />;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={clsx(field, "min-h-24", className)} {...p} />;
}
export function Select({ className, ...p }: ComponentProps<"select">) {
  return <select className={clsx(field, className)} {...p} />;
}
export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={clsx("block", className)}>
      <span className="mb-1 block text-sm font-semibold text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
export function Checkbox({ label, ...p }: ComponentProps<"input"> & { label: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" className="h-6 w-6 accent-[var(--brand)]" {...p} />
      <span>{label}</span>
    </label>
  );
}
export function Table({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <table className="w-full text-left text-sm md:text-base">
        <thead className="bg-surface-2 text-muted">
          <tr>{head.map((h, i) => <th key={i} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
      {empty && <p className="p-6 text-center text-muted">—</p>}
    </div>
  );
}
export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={clsx("px-3 py-2 align-top", className)}>{children}</td>;
}
export function Stat({ label, value, tone: t, hint }: { label: string; value: ReactNode; tone?: Tone; hint?: ReactNode }) {
  const color = t ? { ok: "text-ok", warn: "text-warn", nok: "text-nok", info: "text-info", idle: "text-idle", brand: "text-brand" }[t] : "text-text";
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="text-sm font-semibold text-muted">{label}</div>
      <div className={clsx("mt-1 text-3xl font-extrabold tabular-nums", color)}>{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}
export function Notice({ tone: t = "info", children }: { tone?: Tone; children: ReactNode }) {
  return <div className={clsx("rounded-lg border p-3 text-sm", tone[t])}>{children}</div>;
}

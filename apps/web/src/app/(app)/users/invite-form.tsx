"use client";
import { useActionState } from "react";
import { inviteUser } from "./actions";
import { Button, Field, Input, Notice, Select } from "@/components/ui";

type Opt = { id: string; label: string };
export function InviteForm({ roles, departments, l }: { roles: Opt[]; departments: Opt[]; l: Record<string, string> }) {
  const [state, action, pending] = useActionState(inviteUser, null);
  return (
    <form action={action} className="space-y-4">
      <p className="text-sm text-muted">{l.help}</p>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label={l.name}><Input name="full_name" required /></Field>
        <Field label={l.email}><Input name="email" type="email" /></Field>
        <Field label={l.role}><Select name="role" defaultValue="worker">{roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</Select></Field>
        <Field label={l.department}><Select name="department_id"><option value="">—</option>{departments.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</Select></Field>
        <Field label={l.validDays}><Input name="valid_days" type="number" min={1} max={30} defaultValue={7} /></Field>
      </div>
      <Button type="submit" disabled={pending}>{l.invite}</Button>
      {state?.error && <Notice tone="nok">{state.error}</Notice>}
      {state?.link && (
        <div className="space-y-2 rounded-lg border-2 border-brand p-4">
          <Notice tone={state.emailSent ? "ok" : "warn"}>{state.emailSent ? l.emailSent : l.emailNotSent}</Notice>
          <div><div className="text-sm font-semibold text-muted">{l.link}</div><code className="block break-all rounded bg-surface-2 p-2">{state.link}</code></div>
          <div><div className="text-sm font-semibold text-muted">{l.code}</div><code className="block rounded bg-surface-2 p-2 text-2xl tracking-widest">{state.code}</code></div>
        </div>
      )}
    </form>
  );
}

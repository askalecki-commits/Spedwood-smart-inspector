"use client";
import { useActionState } from "react";
import { addUserManually } from "./actions";
import { Button, Field, Input, Notice, Select } from "@/components/ui";

type Opt = { id: string; label: string };
export function AddUserForm({ roles, departments, l }: { roles: Opt[]; departments: Opt[]; l: Record<string, string> }) {
  const [state, action, pending] = useActionState(addUserManually, null);
  const err = state?.error === "no_admin_key" ? l.noAdminKey : state?.error === "login" || state?.error?.includes("login") ? l.loginInvalid : state?.error;
  return (
    <form action={action} className="space-y-4" autoComplete="off">
      <p className="text-sm text-muted">{l.help}</p>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label={l.name}><Input name="full_name" required minLength={2} /></Field>
        <Field label={l.login} hint={l.loginHint}><Input name="login" required minLength={3} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></Field>
        <Field label={l.password}><Input name="password" type="text" required minLength={10} maxLength={72} autoComplete="new-password" spellCheck={false} /></Field>
        <Field label={l.role}><Select name="role" defaultValue="worker">{roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</Select></Field>
        <Field label={l.department}><Select name="department_id"><option value="">—</option>{departments.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</Select></Field>
      </div>
      <Button type="submit" disabled={pending}>{l.add}</Button>
      {err && <Notice tone="nok">{err}</Notice>}
      {state?.login && <Notice tone="ok">{(state.passwordSet ? l.added : l.addedExisting).replace("{login}", state.login)}</Notice>}
    </form>
  );
}

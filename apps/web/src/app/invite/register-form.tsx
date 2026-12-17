"use client";
import { useActionState } from "react";
import { registerWithInvitation } from "./actions";
import { Button, Field, Input, Notice } from "@/components/ui";
import { getDict } from "@/lib/i18n";

/** New account from an invitation link: password set here, account created already confirmed (no e-mail). */
export function RegisterForm({ token, email, fullName }: { token: string; email: string | null; fullName: string }) {
  const t = getDict("pl");
  const [state, action, pending] = useActionState(registerWithInvitation, null);
  const msg = state?.error && ({ invalid: t.auth.inviteInvalid, account_exists: t.auth.accountExists, email_mismatch: t.auth.emailMismatch,
    weak: t.auth.passwordHint, login: t.auth.loginInvalid, server: t.auth.serverError } as const)[state.error];
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label={t.auth.fullName}><Input name="full_name" required minLength={2} defaultValue={fullName} autoComplete="name" /></Field>
      <Field label={t.auth.loginOrEmail}>
        <Input name="login" required minLength={3} defaultValue={email ?? ""} readOnly={!!email} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" />
      </Field>
      <Field label={t.auth.password} hint={t.auth.passwordHint}><Input name="password" type="password" required minLength={10} maxLength={72} autoComplete="new-password" /></Field>
      {msg && <Notice tone="nok">{msg}</Notice>}
      <Button type="submit" disabled={pending} className="w-full">{t.auth.register}</Button>
    </form>
  );
}

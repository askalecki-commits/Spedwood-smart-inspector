"use client";
import { useActionState } from "react";
import { acceptInvitation } from "./actions";
import { Button, Field, Input, Notice } from "@/components/ui";
import { getDict } from "@/lib/i18n";

export function AcceptForm({ secret, askCode }: { secret?: string; askCode?: boolean }) {
  const t = getDict("pl");
  const [state, action, pending] = useActionState(acceptInvitation, null);
  return (
    <form action={action} className="space-y-4">
      {askCode ? (
        <Field label={t.auth.code}><Input name="secret" required placeholder="XXXXX-XXXXX" autoCapitalize="characters" className="font-mono text-xl tracking-widest" /></Field>
      ) : (
        <input type="hidden" name="secret" value={secret} />
      )}
      {state?.error && <Notice tone="nok">{t.auth.inviteInvalid}</Notice>}
      <Button type="submit" disabled={pending} className="w-full">{t.auth.accept}</Button>
    </form>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, Input, Notice } from "@/components/ui";
import { getDict } from "@/lib/i18n";
import { toAuthEmail } from "@/lib/login";

export function LoginForm({ next }: { next?: string }) {
  const t = getDict("pl");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(null);
    const fd = new FormData(e.currentTarget);
    const { error } = await createClient().auth.signInWithPassword({
      email: toAuthEmail(String(fd.get("email"))), password: String(fd.get("password")),
    });
    setBusy(false);
    if (error) return setError(t.auth.invalid);
    router.replace(target);
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label={t.auth.loginOrEmail}><Input name="email" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" required /></Field>
      <Field label={t.auth.password}><Input name="password" type="password" autoComplete="current-password" required /></Field>
      {error && <Notice tone="nok">{error}</Notice>}
      <Button type="submit" disabled={busy} className="w-full">{t.auth.login}</Button>
    </form>
  );
}

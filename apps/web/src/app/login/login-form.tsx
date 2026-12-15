"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, Input, Notice } from "@/components/ui";
import { getDict } from "@/lib/i18n";

export function LoginForm({ next }: { next?: string }) {
  const t = getDict("pl");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(null);
    const fd = new FormData(e.currentTarget);
    const { error } = await createClient().auth.signInWithPassword({
      email: String(fd.get("email")), password: String(fd.get("password")),
    });
    setBusy(false);
    if (error) return setError(t.auth.invalid);
    router.replace(target);
    router.refresh();
  }
  async function magic(e: React.MouseEvent) {
    e.preventDefault();
    const form = (e.currentTarget as HTMLButtonElement).form!;
    const email = String(new FormData(form).get("email") || "");
    if (!email) return;
    setBusy(true);
    const { error } = await createClient().auth.signInWithOtp({
      email, options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}` },
    });
    setBusy(false);
    if (error) setError(error.message); else setInfo(t.auth.magicSent);
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label={t.auth.email}><Input name="email" type="email" autoComplete="email" required /></Field>
      <Field label={t.auth.password}><Input name="password" type="password" autoComplete="current-password" required /></Field>
      {error && <Notice tone="nok">{error}</Notice>}
      {info && <Notice tone="ok">{info}</Notice>}
      <Button type="submit" disabled={busy} className="w-full">{t.auth.login}</Button>
      <Button type="button" variant="secondary" disabled={busy} onClick={magic} className="w-full">{t.auth.magicLink}</Button>
    </form>
  );
}

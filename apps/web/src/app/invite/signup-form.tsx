"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, Input, Notice } from "@/components/ui";
import { getDict } from "@/lib/i18n";

export function SignupForm({ returnTo }: { returnTo: string }) {
  const t = getDict("pl");
  const router = useRouter();
  const [msg, setMsg] = useState<{ tone: "ok" | "nok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password"));
    if (password.length < 10) return setMsg({ tone: "nok", text: t.auth.passwordHint });
    setBusy(true);
    const { data, error } = await createClient().auth.signUp({
      email: String(fd.get("email")), password,
      options: { data: { full_name: String(fd.get("full_name")) }, emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(returnTo)}` },
    });
    setBusy(false);
    if (error) return setMsg({ tone: "nok", text: error.message });
    if (data.session) { router.refresh(); return; }
    setMsg({ tone: "ok", text: t.auth.magicSent });
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label={t.auth.fullName}><Input name="full_name" required autoComplete="name" /></Field>
      <Field label={t.auth.email}><Input name="email" type="email" required autoComplete="email" /></Field>
      <Field label={t.auth.password} hint={t.auth.passwordHint}><Input name="password" type="password" minLength={10} required autoComplete="new-password" /></Field>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Button type="submit" disabled={busy} className="w-full">{t.auth.signup}</Button>
    </form>
  );
}

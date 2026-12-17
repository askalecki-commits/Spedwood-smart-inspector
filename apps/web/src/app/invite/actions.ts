"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ORG_COOKIE } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureAccount } from "@/lib/accounts";
import { isValidLogin, toAuthEmail } from "@/lib/login";
import { findInvitation } from "@/lib/invitations";

export async function acceptInvitation(_prev: { error?: string } | null, fd: FormData): Promise<{ error?: string }> {
  const secret = z.string().trim().min(8).max(200).safeParse(fd.get("secret"));
  if (!secret.success) return { error: "invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", { p_secret: secret.data });
  if (error || !data) return { error: "invalid" };
  (await cookies()).set(ORG_COOKIE, data as string, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  redirect("/dashboard");
}

export type RegisterResult = { error?: "invalid" | "account_exists" | "email_mismatch" | "weak" | "login" | "server" } | null;

/**
 * New worker opens the invitation link, sets a password and is in – no confirmation e-mail.
 * The account is created already confirmed (service role) only for a valid, open invitation.
 */
export async function registerWithInvitation(_prev: RegisterResult, fd: FormData): Promise<RegisterResult> {
  const p = z.object({
    token: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
    full_name: z.string().trim().min(2).max(200),
    login: z.string().trim().min(3).max(200),
    password: z.string().max(72),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "invalid" };
  if (p.data.password.length < 10) return { error: "weak" };
  const inv = await findInvitation(p.data.token);
  if (!inv) return { error: "invalid" };
  const email = inv.email ?? (isValidLogin(p.data.login) ? toAuthEmail(p.data.login) : null);
  if (!email) return { error: "login" };
  if (inv.email && toAuthEmail(p.data.login) !== inv.email.toLowerCase()) return { error: "email_mismatch" };
  const admin = createAdminClient()!;
  try {
    const r = await ensureAccount(admin, { email, password: p.data.password, fullName: p.data.full_name });
    if (!r.passwordSet) return { error: "account_exists" };
  } catch {
    return { error: "server" };
  }
  const supabase = await createClient();
  const { error: e1 } = await supabase.auth.signInWithPassword({ email, password: p.data.password });
  if (e1) return { error: "server" };
  const { data: org, error: e2 } = await supabase.rpc("accept_invitation", { p_secret: p.data.token });
  if (e2 || !org) return { error: "invalid" };
  (await cookies()).set(ORG_COOKIE, org as string, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 });
  redirect("/");
}

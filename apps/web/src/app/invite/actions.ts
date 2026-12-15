"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ORG_COOKIE } from "@/lib/auth";

export async function acceptInvitation(_prev: { error?: string } | null, fd: FormData): Promise<{ error?: string }> {
  const secret = z.string().trim().min(8).max(200).safeParse(fd.get("secret"));
  if (!secret.success) return { error: "invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", { p_secret: secret.data });
  if (error || !data) return { error: "invalid" };
  (await cookies()).set(ORG_COOKIE, data as string, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  redirect("/dashboard");
}

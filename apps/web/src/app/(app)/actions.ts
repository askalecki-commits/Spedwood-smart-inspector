"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ORG_COOKIE, getContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const cookieOpts = { path: "/", httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 };

export async function switchOrg(fd: FormData) {
  const ctx = await getContext();
  const org = String(fd.get("org"));
  if (ctx?.memberships.some((m) => m.org_id === org)) (await cookies()).set(ORG_COOKIE, org, cookieOpts);
  redirect("/dashboard");
}

export async function savePreferences(fd: FormData) {
  const ctx = await getContext();
  if (!ctx) redirect("/login");
  const p = z.object({
    full_name: z.string().trim().min(1).max(200),
    language: z.enum(["pl", "en", "uk", "de"]),
    theme: z.enum(["system", "light", "dark"]),
  }).parse(Object.fromEntries(fd));
  const supabase = await createClient();
  await supabase.from("profiles").update(p).eq("id", ctx.userId);
  const c = await cookies();
  c.set("ssi_theme", p.theme, cookieOpts);
  c.set("ssi_lang", p.language, cookieOpts);
  revalidatePath("/", "layout");
}

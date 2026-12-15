import "server-only";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Permission } from "@/lib/types";

/** Server action guard: authenticated + permission in the active organization. RLS re-checks every write. */
export async function guard(perm?: Permission) {
  const ctx = await getContext();
  if (!ctx || !ctx.org) redirect("/login");
  if (perm && !ctx.perms.has(perm)) redirect("/forbidden");
  const supabase = await createClient();
  return { ctx, supabase, orgId: ctx.org.org_id };
}

/** Redirect back to a page with an error message (shown by <FormMessage/>). */
export function fail(path: string, message: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}error=${encodeURIComponent(message.slice(0, 300))}`);
}
export function ok(path: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}ok=1`);
}

export function parse<T extends z.ZodTypeAny>(schema: T, fd: FormData, back: string): z.infer<T> {
  const raw: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    if (k in raw) raw[k] = ([] as unknown[]).concat(raw[k], v);
    else raw[k] = v;
  }
  const r = schema.safeParse(raw);
  if (!r.success) fail(back, r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  return r.data;
}

// form helpers
export const optStr = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(5000).nullable().optional());
export const optUuid = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().uuid().nullable().optional());
export const optNum = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().finite().nullable().optional());
export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
export const csv = z.preprocess((v) => typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : [], z.array(z.string().max(200)));
export const lines = z.preprocess((v) => typeof v === "string" ? v.split("\n").map((s) => s.trim()).filter(Boolean) : [], z.array(z.string().max(1000)));

"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail, ok } from "@/lib/actions";

export async function replaceQr(fd: FormData) {
  const back = String(fd.get("back") || "/qr");
  const safeBack = back.startsWith("/") && !back.startsWith("//") ? back : "/qr";
  const { supabase } = await guard("qr.manage");
  const p = z.object({ id: z.string().uuid(), reason: z.string().trim().min(2).max(500) }).safeParse(Object.fromEntries(fd));
  if (!p.success) fail(safeBack, "reason required");
  const { error } = await supabase.rpc("replace_qr_code", { p_qr_id: p.data.id, p_reason: p.data.reason });
  if (error) fail(safeBack, error.message);
  revalidatePath(safeBack);
  ok(safeBack);
}

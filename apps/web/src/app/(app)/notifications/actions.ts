"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { guard, fail } from "@/lib/actions";

export async function markRead(fd: FormData) {
  const { supabase, ctx } = await guard();
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) fail("/notifications", "invalid id");
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id.data).eq("user_id", ctx.userId).is("read_at", null);
  if (error) fail("/notifications", error.message);
  revalidatePath("/", "layout");
}

export async function markAllRead() {
  const { supabase, ctx, orgId } = await guard();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", ctx.userId).eq("org_id", orgId).is("read_at", null);
  if (error) fail("/notifications", error.message);
  revalidatePath("/", "layout");
}

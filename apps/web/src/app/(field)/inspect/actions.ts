"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Worker confirms reading the published revision (RLS allows only own rows on approved revisions). */
export async function acknowledgeField(fd: FormData) {
  const ctx = await requireContext("walks.execute");
  const id = z.string().uuid().parse(fd.get("id"));
  const rev = z.string().uuid().parse(fd.get("revision_id"));
  const supabase = await createClient();
  const { error } = await supabase.from("instruction_acknowledgements")
    .insert({ org_id: ctx.org.org_id, instruction_id: id, revision_id: rev, user_id: ctx.userId, device_id: "web-field" });
  const back = `/inspect/instructions/${id}`;
  if (error && !/duplicate|unique/i.test(error.message)) redirect(`${back}?error=${encodeURIComponent(error.message.slice(0, 200))}`);
  revalidatePath(back);
  redirect(back);
}

import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";

/** Managers land on the dashboard, field workers on the phone inspection view. */
export default async function Home() {
  const ctx = await getContext();
  if (ctx?.org && !ctx.perms.has("reports.view") && ctx.perms.has("walks.execute")) redirect("/inspect");
  redirect("/dashboard");
}

import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { LinkButton } from "@/components/ui";

/**
 * Scanned QR code opened in a browser (e.g. phone camera without the app).
 * Login is enforced by the proxy; resolve_qr returns nothing for non-members.
 */
export default async function QrResolve({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ctx = await getContext();
  if (!ctx) redirect(`/login?next=/q/${encodeURIComponent(token)}`);
  const t = getDict(ctx.lang);
  const supabase = await createClient();
  const { data } = await supabase.rpc("resolve_qr", { p_token: token });
  const qr = data?.[0];
  if (qr && qr.status === "active") {
    if (qr.entity_type === "control_point") {
      const { data: cp } = await supabase.from("control_points").select("instruction_id").eq("id", qr.entity_id).single();
      // workers get the assigned instruction; managers the point card
      if (cp?.instruction_id && !ctx.perms.has("control_points.manage")) redirect(`/instructions/${cp.instruction_id}`);
      redirect(`/control-points/${qr.entity_id}`);
    }
    if (qr.entity_type === "instruction") redirect(`/instructions/${qr.entity_id}`);
    if (qr.entity_type === "asset") redirect(`/structure/assets/${qr.entity_id}`);
    redirect(`/structure?location=${qr.entity_id}`);
  }
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">{qr ? t.qr.revokedInfo : t.qr.notFound}</h1>
      <LinkButton href="/dashboard">{t.common.back}</LinkButton>
    </main>
  );
}

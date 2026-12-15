import Link from "next/link";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/logo";
import { Nav } from "@/components/nav";
import { switchOrg } from "./actions";
import type { Permission } from "@/lib/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const supabase = await createClient();
  const { count: unread } = await supabase.from("notifications").select("id", { count: "exact", head: true })
    .eq("user_id", ctx.userId).is("read_at", null);

  const items: { href: string; label: string; perm?: Permission }[] = [
    { href: "/dashboard", label: t.nav.dashboard, perm: "reports.view" },
    { href: "/inspect", label: t.field.nav, perm: "walks.execute" },
    { href: "/walks", label: t.nav.walks },
    { href: "/reports", label: t.reports.nav, perm: "reports.view" },
    { href: "/issues", label: t.nav.issues },
    { href: "/instructions", label: t.nav.instructions },
    { href: "/control-points", label: t.nav.controlPoints },
    { href: "/walk-templates", label: t.nav.walkTemplates, perm: "walks.manage" },
    { href: "/schedules", label: t.nav.schedules, perm: "walks.manage" },
    { href: "/checklists", label: t.nav.checklists, perm: "checklists.manage" },
    { href: "/qr", label: t.nav.qr, perm: "qr.manage" },
    { href: "/structure", label: t.nav.structure },
    { href: "/users", label: t.nav.users, perm: "users.manage" },
    { href: "/audit", label: t.nav.audit, perm: "audit.view" },
    { href: "/settings", label: t.nav.settings },
  ];
  const visible = items.filter((i) => !i.perm || ctx.perms.has(i.perm));

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="no-print bg-nav text-nav-text md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:overflow-y-auto">
        <div className="flex items-center justify-between p-4 text-amber-400"><Link href="/dashboard"><Logo className="text-base" /></Link></div>
        {ctx.memberships.length > 1 ? (
          <form action={switchOrg} className="px-4 pb-3">
            <select name="org" defaultValue={ctx.org.org_id} className="w-full rounded-md bg-white/10 p-2 text-sm">
              {ctx.memberships.map((m) => <option key={m.org_id} value={m.org_id} className="text-black">{m.org_name}</option>)}
            </select>
            <button className="mt-1 text-xs underline">{t.auth.orgSwitch} ✓</button>
          </form>
        ) : (
          <div className="px-4 pb-3 text-sm opacity-80">{ctx.org.org_name}</div>
        )}
        <Nav items={visible} />
        <div className="border-t border-white/10 p-4 text-sm">
          <Link href="/notifications" className="mb-2 flex items-center justify-between rounded-md px-2 py-2 hover:bg-white/10">
            <span>{t.nav.notifications}</span>
            {!!unread && <span className="rounded-full bg-amber-500 px-2 text-xs font-bold text-black">{unread}</span>}
          </Link>
          <div className="px-2 opacity-80">{ctx.fullName || ctx.email}</div>
          <div className="px-2 text-xs opacity-60">{t.roles[ctx.org.role]}</div>
          <form action="/auth/signout" method="post"><button className="mt-2 px-2 underline">{t.nav.logout}</button></form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        {ctx.org.is_demo && (
          <div className="no-print mb-4 rounded-lg border border-amber-500/50 bg-amber-500/10 p-2 text-sm font-semibold text-warn">⚠ {t.common.demoNotice}</div>
        )}
        {children}
      </main>
    </div>
  );
}

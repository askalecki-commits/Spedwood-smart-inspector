import Link from "next/link";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { Logo } from "@/components/logo";

/** Phone-first shell for field workers (no sidebar, large touch targets). */
export default async function FieldLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireContext("walks.execute");
  const t = getDict(ctx.lang);
  return (
    <div className="mx-auto min-h-screen max-w-xl bg-surface">
      <header className="flex items-center justify-between gap-2 bg-[#1f2933] px-4 py-3 text-white">
        <Link href="/inspect"><Logo className="text-sm" /></Link>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/inspect/instructions" className="underline">{t.field.instructions}</Link>
          {ctx.perms.has("reports.view") && <Link href="/dashboard" className="underline">{t.nav.dashboard}</Link>}
          <form action="/auth/signout" method="post"><button className="underline">{t.nav.logout}</button></form>
        </div>
      </header>
      {children}
    </div>
  );
}

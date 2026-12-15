import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { Logo } from "@/components/logo";
import { Notice } from "@/components/ui";
import { AcceptForm } from "../invite/accept-form";

export default async function JoinPage() {
  const ctx = await getContext();
  if (!ctx) redirect("/login?next=/join");
  const t = getDict(ctx.lang);
  return (
    <main className="flex min-h-screen items-center justify-center bg-nav p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-surface p-6 shadow-xl">
        <div className="text-brand"><Logo /></div>
        <h1 className="text-2xl font-extrabold">{t.auth.joinWithCode}</h1>
        {!ctx.org && <Notice>{t.auth.noOrg}</Notice>}
        <AcceptForm askCode />
        <form action="/auth/signout" method="post"><button className="w-full text-center text-muted underline">{t.nav.logout}</button></form>
      </div>
    </main>
  );
}

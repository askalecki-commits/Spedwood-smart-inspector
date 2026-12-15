import Link from "next/link";
import { getContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { Logo } from "@/components/logo";
import { AcceptForm } from "../accept-form";
import { SignupForm } from "../signup-form";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ctx = await getContext();
  const t = getDict(ctx?.lang);
  const here = `/invite/${encodeURIComponent(token)}`;
  return (
    <main className="flex min-h-screen items-center justify-center bg-nav p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-surface p-6 shadow-xl">
        <div className="text-brand"><Logo /></div>
        <h1 className="text-2xl font-extrabold">{t.auth.accept}</h1>
        {ctx ? (
          <>
            <p className="text-muted">{ctx.email}</p>
            <AcceptForm secret={token} />
          </>
        ) : (
          <>
            <SignupForm returnTo={here} />
            <Link className="block text-center font-semibold text-brand underline" href={`/login?next=${encodeURIComponent(here)}`}>{t.auth.haveAccount}</Link>
          </>
        )}
      </div>
    </main>
  );
}

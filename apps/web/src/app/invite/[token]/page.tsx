import Link from "next/link";
import { getContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { Logo } from "@/components/logo";
import { AcceptForm } from "../accept-form";
import { SignupForm } from "../signup-form";
import { RegisterForm } from "../register-form";
import { findInvitation } from "@/lib/invitations";
import { createAdminClient } from "@/lib/supabase/admin";
import { Notice } from "@/components/ui";
import { fill } from "@/lib/field-rules";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ctx = await getContext();
  const t = getDict(ctx?.lang);
  const here = `/invite/${encodeURIComponent(token)}`;
  const hasAdmin = !!createAdminClient();
  const inv = !ctx && hasAdmin ? await findInvitation(token) : null;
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
            {inv && <p className="font-semibold">{fill(t.auth.inviteTo, { org: inv.orgName })}</p>}
            {hasAdmin
              ? (inv ? <RegisterForm token={token} email={inv.email} fullName={inv.fullName} /> : <Notice tone="nok">{t.auth.inviteInvalid}</Notice>)
              : <SignupForm returnTo={here} />}
            <Link className="block text-center font-semibold text-brand underline" href={`/login?next=${encodeURIComponent(here)}`}>{t.auth.haveAccount}</Link>
          </>
        )}
      </div>
    </main>
  );
}

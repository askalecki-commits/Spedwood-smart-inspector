import { redirect } from "next/navigation";
import { getContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const ctx = await getContext();
  if (ctx) redirect(sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/dashboard");
  const t = getDict("pl");
  return (
    <main className="flex min-h-screen items-center justify-center bg-nav p-4">
      <div className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-xl">
        <div className="mb-6 text-brand"><Logo /></div>
        <h1 className="mb-1 text-2xl font-extrabold">{t.auth.login}</h1>
        <p className="mb-6 text-muted">{t.app.tagline}</p>
        <LoginForm next={sp.next} />
      </div>
    </main>
  );
}

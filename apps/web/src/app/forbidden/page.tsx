import { LinkButton } from "@/components/ui";
import { t } from "@/lib/auth";

export default async function Forbidden() {
  const d = await t();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">{d.common.noPermission}</h1>
      <LinkButton href="/dashboard">{d.common.back}</LinkButton>
    </main>
  );
}

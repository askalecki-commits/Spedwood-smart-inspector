import Link from "next/link";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/format";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { markAllRead, markRead } from "./actions";

const HREF: Record<string, (id: string) => string> = {
  walk: (id) => `/walks/${id}`, issue: (id) => `/issues/${id}`, instruction: (id) => `/instructions/${id}`,
};
const CRITICAL = new Set(["critical_hazard", "walk_missed", "issue_escalated"]);

export default async function Notifications({ searchParams }: { searchParams: Promise<{ unread?: string; error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const sp = await searchParams;
  const unread = sp.unread === "1";
  const supabase = await createClient();
  let q = supabase.from("notifications").select("id, type, title, body, entity_type, entity_id, read_at, created_at")
    .eq("user_id", ctx.userId).eq("org_id", ctx.org.org_id).order("created_at", { ascending: false }).limit(200);
  if (unread) q = q.is("read_at", null);
  const { data } = await q;
  return (
    <>
      <PageHeader title={t.notif.title} actions={
        <div className="flex gap-2">
          <Link href={unread ? "/notifications" : "/notifications?unread=1"} className="rounded-lg border border-border px-4 py-2 font-semibold">{unread ? t.common.all : t.notif.unreadOnly}</Link>
          <form action={markAllRead}><Button type="submit" variant="secondary">{t.notif.markAll}</Button></form>
        </div>} />
      <div className="mb-4"><FormMessage sp={sp} okText={t.common.saved} /></div>
      <Card>
        {!data?.length ? <p className="text-muted">{t.notif.empty}</p> : (
          <ul className="divide-y divide-border">
            {data.map((n) => {
              const href = n.entity_type && n.entity_id && HREF[n.entity_type]?.(n.entity_id);
              return (
                <li key={n.id} className={`flex flex-wrap items-start gap-3 py-3 ${n.read_at ? "opacity-70" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read_at && <Badge tone={CRITICAL.has(n.type) ? "nok" : "info"}>●</Badge>}
                      {href ? <Link href={href} className="font-semibold text-brand underline">{n.title}</Link> : <span className="font-semibold">{n.title}</span>}
                    </div>
                    {n.body && <p className="mt-1 text-sm">{n.body}</p>}
                    <p className="mt-1 text-xs text-muted">{fmtDateTime(n.created_at, ctx.lang)}</p>
                  </div>
                  {!n.read_at && <form action={markRead}><input type="hidden" name="id" value={n.id} /><Button type="submit" variant="secondary">{t.notif.markRead}</Button></form>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

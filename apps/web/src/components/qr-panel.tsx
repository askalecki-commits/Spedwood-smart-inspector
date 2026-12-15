import { Badge, Card } from "@/components/ui";
import type { Dict } from "@/lib/i18n";
import { fmtDateTime } from "@/lib/format";
import { replaceQr } from "@/app/(app)/qr/actions";
import { qrPayload } from "@/lib/qr";
import type { Lang } from "@/lib/i18n";

type Qr = { id: string; token: string; status: string; print_count: number; last_printed_at: string | null; created_at: string; revoke_reason: string | null };

export function QrPanel({ t, codes, canManage, back, lang }: { t: Dict; codes: Qr[]; canManage: boolean; back: string; lang: Lang }) {
  const active = codes.find((c) => c.status === "active");
  return (
    <Card title={t.cp.qr}>
      {active ? (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/qr/${active.token}/svg`} alt="QR" className="mx-auto w-48 rounded border border-border bg-white" />
          <p className="break-all text-center font-mono text-xs text-muted">{qrPayload(active.token)}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <a className="rounded-lg border border-border px-3 py-2 font-semibold" href={`/api/qr/${active.token}/png`}>{t.qr.png}</a>
            <a className="rounded-lg border border-border px-3 py-2 font-semibold" href={`/api/qr/${active.token}/svg`} download>{t.qr.svg}</a>
          </div>
          <p className="text-center text-sm text-muted">{t.qr.printCount}: {active.print_count} · {t.qr.lastPrinted}: {fmtDateTime(active.last_printed_at, lang)}</p>
          {canManage && (
            <form action={replaceQr} className="space-y-2 rounded-lg border border-nok/40 p-3">
              <input type="hidden" name="id" value={active.id} /><input type="hidden" name="back" value={back} />
              <input name="reason" placeholder={t.common.reason} className="w-full rounded border border-border bg-surface p-2" required />
              <p className="text-xs text-muted">{t.qr.replaceConfirm}</p>
              <button className="w-full rounded-lg bg-nok px-3 py-2 font-semibold text-white">{t.qr.replace}</button>
            </form>
          )}
        </div>
      ) : <p className="text-muted">—</p>}
      {codes.filter((c) => c.status === "revoked").length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-muted">
          {codes.filter((c) => c.status === "revoked").map((c) => (
            <li key={c.id}><Badge>{t.qr.revoked}</Badge> {fmtDateTime(c.created_at, lang)} {c.revoke_reason ? `– ${c.revoke_reason}` : ""}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

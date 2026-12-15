"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import type { Dict } from "@/lib/i18n";
import {
  answerPassed, evaluate, fill, isVisible, itemsFor, matchScan, PROBLEM, tokenFromPayload, validate,
  type ControlPoint, type Item, type Result, type Status, type Walk,
} from "@/lib/field-rules";
import { enqueue, finishState, flush, listEntries, pendingCount, requestFinish } from "@/lib/field-queue";
import { QrScanner } from "./qr-scanner";
import { PhotoInput } from "./photo-input";
import { SignaturePad } from "./signature-pad";

type T = Pick<Dict, "field" | "common" | "walk">;
type LocalState = { status: string; state: "pending" | "accepted" | "rejected"; reason?: string };

const STATUS_STYLE: Record<string, string> = {
  ok: "border-ok bg-ok/15", nok: "border-nok bg-nok/15", needs_repair: "border-warn bg-warn/15",
  critical: "border-nok bg-nok/30", na: "border-idle bg-idle/15", skipped: "border-warn bg-warn/10",
};

export function WalkRunner({ walk, cps, orgId, t }: { walk: Walk; cps: Record<string, ControlPoint>; orgId: string; t: T }) {
  const f = t.field;
  const [local, setLocal] = useState<Record<string, LocalState>>({});
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);
  const [finished, setFinished] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [current, setCurrent] = useState<{ cp: ControlPoint; token: string; at: Date } | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: "ok" | "nok" } | null>(null);
  const [skipping, setSkipping] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const m: Record<string, LocalState> = {};
    for (const e of await listEntries()) if (e.result.walk_id === walk.id) m[e.result.control_point_id] = { status: e.result.status, state: e.state, reason: e.reason };
    setLocal(m);
    setPending(await pendingCount());
    const fin = await finishState(walk.id);
    setFinished(fin ? fin.status ?? "pending" : null);
  }, [walk.id]);

  const sync = useCallback(async () => {
    if (!navigator.onLine) { setOnline(false); return; }
    const r = await flush(orgId);
    setOnline(r.ok);
    if (r.ok) setMessage((m) => (m?.text === f.savedOffline ? { text: f.saved, tone: "ok" } : m));
    await refresh();
  }, [orgId, refresh, f.savedOffline, f.saved]);

  useEffect(() => {
    const first = setTimeout(() => { void refresh().then(sync); }, 0);
    const on = () => { setOnline(true); void sync(); };
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    const timer = setInterval(sync, 60_000);
    return () => { clearTimeout(first); window.removeEventListener("online", on); window.removeEventListener("offline", off); clearInterval(timer); };
  }, [refresh, sync]);

  const statusOf = (cpId: string): LocalState | undefined => {
    const server = walk.done.find((d) => d.control_point_id === cpId);
    return local[cpId] ?? (server ? { status: server.status, state: "accepted" } : undefined);
  };
  const done = useMemo(() => {
    const s = new Set(walk.done.map((d) => d.control_point_id));
    Object.entries(local).forEach(([k, v]) => (v.state === "rejected" ? s.delete(k) : s.add(k)));
    return s;
  }, [walk.done, local]);
  const points = useMemo(() => [...walk.points].sort((a, b) => a.position - b.position), [walk.points]);

  const onScan = useCallback((raw: string, at: Date) => {
    setScanning(false);
    const token = tokenFromPayload(raw);
    const m = token ? matchScan(token, walk, cps, done) : { check: "unknown" as const };
    const code = "cp" in m && m.cp ? m.cp.code : "";
    const err = {
      unknown: f.unknownCode, not_in_walk: fill(f.notInWalk, { code }), already_done: fill(f.alreadyDone, { code }),
      wrong_order: fill(f.wrongOrder, { code: "next" in m && m.next ? m.next.code : "?" }), ok: null,
    }[m.check];
    if (err) { setMessage({ text: err, tone: "nok" }); return; }
    setMessage(null);
    setCurrent({ cp: (m as { cp: ControlPoint }).cp, token: token!, at });
  }, [walk, cps, done, f]);

  async function saveSkip(cp: ControlPoint, reason: string) {
    const now = new Date().toISOString();
    const r: Result = { client_uuid: crypto.randomUUID(), walk_id: walk.id, control_point_id: cp.id, status: "skipped", qr_token: null, scan_method: null,
      scanned_at: null, started_at: now, finished_at: now, comment: null, na_reason: null, skip_reason: reason, answers: {}, photo_count: 0 };
    if (validate(r, cp, [])) return;
    await enqueue(r, []);
    setSkipping(null);
    await refresh();
    void sync();
  }

  async function finish() {
    const missing = points.filter((p) => p.required && !(done.has(p.control_point_id) && statusOf(p.control_point_id)?.status !== "skipped")).length;
    if (missing > 0 && !window.confirm(fill(f.finishIncomplete, { count: missing }))) return;
    await requestFinish(walk.id);
    await refresh();
    void sync();
  }

  if (current) {
    return <PointForm walk={walk} cp={current.cp} token={current.token} scannedAt={current.at} t={t}
      onCancel={() => setCurrent(null)}
      onSaved={async (offline) => { setCurrent(null); setMessage({ text: offline ? f.savedOffline : f.saved, tone: "ok" }); await refresh(); void sync(); }} />;
  }

  return (
    <div className="pb-40">
      {scanning && <QrScanner onResult={onScan} onClose={() => setScanning(false)} hint={f.scanHint} errorText={f.cameraError} closeText={t.common.cancel} />}
      <div className={clsx("sticky top-0 z-10 flex items-center justify-between gap-2 px-4 py-2 text-sm", online ? "bg-surface-2" : "bg-warn/25")}>
        <span>{online ? `${fill(f.progress, { done: done.size, total: points.length })}` : f.offline}</span>
        {pending > 0 && <button type="button" onClick={sync} className="rounded-lg border border-border px-3 py-1 font-semibold">{fill(f.pending, { count: pending })} · {f.sendNow}</button>}
      </div>
      {message && <p role="status" className={clsx("mx-4 mt-3 rounded-xl p-3 text-base font-semibold", message.tone === "ok" ? "bg-ok/15" : "bg-nok/15 text-nok")}>{message.text}</p>}
      <ol className="mt-2 divide-y divide-border">
        {points.map((p) => {
          const cp = cps[p.control_point_id];
          const st = statusOf(p.control_point_id);
          return (
            <li key={p.control_point_id} className="px-4 py-3">
              <div className="flex items-start gap-3">
                <span className={clsx("mt-1 inline-flex h-9 min-w-9 items-center justify-center rounded-full border-2 px-2 text-sm font-bold", st && st.state !== "rejected" ? STATUS_STYLE[st.status] : "border-border")}>{p.position}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{cp?.code} {cp?.name}</p>
                  {cp?.location && <p className="text-sm text-muted">{cp.location}</p>}
                  {st && st.state !== "rejected" && <p className="text-sm">{t.walk.results[st.status as keyof typeof t.walk.results]}{st.state === "pending" ? " · ⏳" : ""}</p>}
                  {st?.state === "rejected" && <p className="text-sm font-semibold text-nok">{f.rejected}: {reasonText(f, st.reason)}</p>}
                </div>
                {!finished && cp && (!st || st.state === "rejected") && skipping !== cp.id && (
                  <button type="button" onClick={() => setSkipping(cp.id)} className="rounded-lg border border-border px-3 py-2 text-sm">{f.skip}</button>
                )}
              </div>
              {skipping === cp?.id && cp && <SkipForm label={f.skipReason} ok={t.common.confirm} cancel={t.common.cancel} onCancel={() => setSkipping(null)} onSubmit={(r) => saveSkip(cp, r)} />}
            </li>
          );
        })}
      </ol>
      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {finished ? (
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">{fill(f.finished, { status: finished === "pending" ? "⏳" : t.walk.statuses[finished as keyof typeof t.walk.statuses] ?? finished })}</p>
            <Link href="/inspect" className="rounded-xl border border-border px-4 py-3 font-semibold">{f.myWalks}</Link>
          </div>
        ) : (
          <div className="flex gap-3">
            <button type="button" onClick={() => setScanning(true)} className="min-h-16 flex-[2] rounded-xl bg-brand text-lg font-bold text-brand-contrast">{f.scan}</button>
            <button type="button" onClick={finish} className="min-h-16 flex-1 rounded-xl border-2 border-border font-semibold">{f.finish}</button>
          </div>
        )}
      </div>
    </div>
  );
}

function reasonText(f: Dict["field"], code?: string) {
  const r = f.reasons as Record<string, string>;
  return code && r[code] ? r[code] : fill(f.reasons.other, { code: code ?? "?" });
}

function SkipForm({ label, ok, cancel, onSubmit, onCancel }: { label: string; ok: string; cancel: string; onSubmit: (r: string) => void; onCancel: () => void }) {
  const [v, setV] = useState("");
  return (
    <div className="mt-2 flex flex-col gap-2">
      <input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder={label} className="min-h-12 rounded-lg border border-border bg-surface px-3" />
      <div className="flex gap-2">
        <button type="button" disabled={!v.trim()} onClick={() => onSubmit(v.trim())} className="min-h-12 flex-1 rounded-lg bg-brand font-semibold text-brand-contrast disabled:opacity-50">{ok}</button>
        <button type="button" onClick={onCancel} className="min-h-12 flex-1 rounded-lg border border-border">{cancel}</button>
      </div>
    </div>
  );
}

function PointForm({ walk, cp, token, scannedAt, t, onCancel, onSaved }: {
  walk: Walk; cp: ControlPoint; token: string; scannedAt: Date; t: T; onCancel: () => void; onSaved: (offline: boolean) => void;
}) {
  const f = t.field;
  const items = useMemo(() => itemsFor(cp, walk), [cp, walk]);
  const [startedAt] = useState(() => new Date());
  const [uuid] = useState(() => crypto.randomUUID());
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [photos, setPhotos] = useState<{ blob: Blob; url: string; item?: string }[]>([]);
  const [status, setStatus] = useState<Status | null>(null);
  const [comment, setComment] = useState("");
  const [naReason, setNaReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanItem, setScanItem] = useState<string | null>(null);
  const ev = evaluate(items, answers);
  const setA = (id: string, v: unknown) => setAnswers((a) => ({ ...a, [id]: v }));
  const addPhoto = (blob: Blob, item?: string) => setPhotos((p) => [...p.filter((x) => !item || x.item !== item), { blob, url: URL.createObjectURL(blob), item }]);

  async function save() {
    if (!status) return;
    const r: Result = {
      client_uuid: uuid, walk_id: walk.id, control_point_id: cp.id, status, qr_token: token, scan_method: "camera",
      scanned_at: scannedAt.toISOString(), started_at: startedAt.toISOString(), finished_at: new Date().toISOString(),
      comment: comment.trim() || null, na_reason: naReason.trim() || null, skip_reason: null,
      answers: Object.fromEntries(Object.entries(answers).filter(([k, v]) => v != null && v !== "" && isVisible(items.find((i) => i.id === k)!, answers))),
      photo_count: photos.length,
    };
    const reason = validate(r, cp, items);
    if (reason) { setError(reasonText(f, reason)); return; }
    setBusy(true);
    await enqueue(r, photos.map((p) => p.blob));
    onSaved(!navigator.onLine);
  }

  const statuses: [Status, string, string][] = [
    ["ok", t.walk.results.ok, "border-ok"], ["nok", t.walk.results.nok, "border-nok"], ["needs_repair", t.walk.results.needs_repair, "border-warn"],
    ["critical", t.walk.results.critical, "border-nok"], ["na", t.walk.results.na, "border-idle"],
  ];

  return (
    <div className="space-y-5 p-4 pb-32">
      {scanItem && <QrScanner onResult={(raw) => { setA(scanItem, tokenFromPayload(raw) ?? raw); setScanItem(null); }} onClose={() => setScanItem(null)}
        hint={f.scanHint} errorText={f.cameraError} closeText={t.common.cancel} />}
      <button type="button" onClick={onCancel} className="text-brand underline">← {f.back}</button>
      <div>
        <h2 className="text-xl font-bold">{cp.code} · {cp.name}</h2>
        {cp.location && <p className="text-muted">{cp.location}</p>}
        {cp.description && <p className="mt-2">{cp.description}</p>}
        {cp.instruction_id && (
          <a href={`/inspect/instructions/${cp.instruction_id}`} target="_blank" rel="noopener"
            className="mt-2 inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-border px-4 font-semibold">📖 {f.openInstruction}</a>
        )}
        {!!cp.inspection_scope?.length && (
          <div className="mt-2"><p className="font-semibold">{f.scope}</p><ul className="list-disc pl-5">{cp.inspection_scope.map((s) => <li key={s}>{s}</li>)}</ul></div>
        )}
      </div>
      {items.filter((i) => isVisible(i, answers)).map((it) => (
        <AnswerField key={it.id} item={it} value={answers[it.id]} t={t} onChange={(v) => setA(it.id, v)}
          onPhoto={(b) => { addPhoto(b, it.id); setA(it.id, it.item_type); }} onScan={() => setScanItem(it.id)} />
      ))}
      <fieldset>
        <legend className="mb-2 text-lg font-semibold">{f.result}</legend>
        <div className="grid grid-cols-2 gap-2">
          {statuses.map(([s, label, border]) => {
            const disabled = s === "ok" && ev.failed > 0;
            return (
              <button key={s} type="button" disabled={disabled} onClick={() => { setStatus(s); setError(null); }}
                className={clsx("min-h-14 rounded-xl border-2 px-2 text-base font-semibold disabled:opacity-40", border, status === s && STATUS_STYLE[s], s === "critical" && "col-span-2")}>
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>
      {status === "na" && <input value={naReason} onChange={(e) => setNaReason(e.target.value)} placeholder={f.naReason} className="min-h-12 w-full rounded-lg border border-border bg-surface px-3" />}
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t.common.comment} rows={3}
        className={clsx("w-full rounded-lg border bg-surface p-3", status && PROBLEM.includes(status) && cp.require_comment_on_nok ? "border-nok" : "border-border")} />
      <div className="flex flex-wrap items-center gap-3">
        <PhotoInput label={f.takePhoto} onPhoto={(b) => addPhoto(b)} annotate={f} />
        {photos.map((p) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={p.url} src={p.url} alt="" className="h-16 w-16 rounded-lg object-cover" onClick={() => setPhotos((x) => x.filter((y) => y !== p))} />
        ))}
      </div>
      {error && <p role="alert" className="rounded-xl bg-nok/15 p-3 font-semibold text-nok">{error}</p>}
      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button type="button" disabled={!status || busy} onClick={save} className="min-h-16 w-full rounded-xl bg-brand text-lg font-bold text-brand-contrast disabled:opacity-50">{f.save}</button>
      </div>
    </div>
  );
}

function AnswerField({ item, value, t, onChange, onPhoto, onScan }: {
  item: Item; value: unknown; t: T; onChange: (v: unknown) => void; onPhoto: (b: Blob) => void; onScan: () => void;
}) {
  const f = t.field;
  const failed = answerPassed(item, value) === false;
  const seg = (opts: [unknown, string][]) => (
    <div className="flex flex-wrap gap-2">
      {opts.map(([v, label]) => (
        <button key={String(v)} type="button" onClick={() => onChange(value === v ? null : v)}
          className={clsx("min-h-12 min-w-14 flex-1 rounded-xl border-2 px-3 font-semibold", value === v ? "border-brand bg-brand text-brand-contrast" : "border-border")}>{label}</button>
      ))}
    </div>
  );
  let field: React.ReactNode;
  switch (item.item_type) {
    case "yes_no": field = seg([[true, t.common.yes], [false, t.common.no]]); break;
    case "ok_nok": field = seg([["ok", "OK"], ["nok", "NOK"]]); break;
    case "rating": field = seg(Array.from({ length: Number(item.max_value ?? 5) }, (_, i) => [i + 1, String(i + 1)] as [unknown, string])); break;
    case "single_choice": field = seg(item.options.map((o) => [o, o] as [unknown, string])); break;
    case "multi_choice": {
      const cur = (value as string[] | undefined) ?? [];
      field = (
        <div className="flex flex-wrap gap-2">
          {item.options.map((o) => (
            <button key={o} type="button" onClick={() => onChange(cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o])}
              className={clsx("min-h-12 rounded-xl border-2 px-3 font-semibold", cur.includes(o) ? "border-brand bg-brand text-brand-contrast" : "border-border")}>{o}</button>
          ))}
        </div>
      );
      break;
    }
    case "number": case "temperature": case "pressure": case "dimension":
      field = (
        <div className="flex items-center gap-2">
          <input inputMode="decimal" defaultValue={value == null ? "" : String(value)}
            onChange={(e) => { const n = Number(e.target.value.replace(",", ".")); onChange(e.target.value.trim() === "" ? null : Number.isFinite(n) ? n : e.target.value); }}
            className={clsx("min-h-12 w-40 rounded-lg border-2 bg-surface px-3 text-lg", failed ? "border-nok" : "border-border")} />
          {item.unit && <span>{item.unit}</span>}
          {failed && <span className="text-sm font-semibold text-nok">{fill(f.outOfRange, { min: item.min_value ?? "–", max: item.max_value ?? "–" })}</span>}
        </div>
      );
      break;
    case "photo": field = <div className="flex items-center gap-3"><PhotoInput label={f.takePhoto} onPhoto={onPhoto} annotate={f} />{value ? "✓" : null}</div>; break;
    case "signature": field = <div><p className="text-sm">{f.signHere}</p><SignaturePad clearText={f.clear} onChange={(b) => (b ? onPhoto(b) : onChange(null))} /></div>; break;
    case "qr_scan": field = <button type="button" onClick={onScan} className="min-h-12 rounded-xl border-2 border-border px-4 font-semibold">{value ? `✓ ${String(value).slice(0, 12)}…` : f.scanCode}</button>; break;
    default: field = <textarea defaultValue={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} rows={2} className="w-full rounded-lg border border-border bg-surface p-3" />;
  }
  return (
    <div>
      <p className={clsx("mb-2 font-semibold", failed && "text-nok")}>{item.question}{item.required && <span className="text-nok"> *</span>}</p>
      {item.help_text && <p className="mb-2 text-sm text-muted">{item.help_text}</p>}
      {field}
    </div>
  );
}

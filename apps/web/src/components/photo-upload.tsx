"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Uploads images/videos directly to the private "media" bucket under <orgId>/<folder>/,
 * storage RLS allows writes only into the user's own organization folder.
 * The stored object path is placed in a hidden input named `name`.
 */
export function PhotoUpload({ orgId, folder, name, initial, initialUrl, accept = "image/*", label, multiple = false }: {
  orgId: string; folder: string; name: string; initial?: string | string[] | null; initialUrl?: Record<string, string>;
  accept?: string; label: string; multiple?: boolean;
}) {
  const [paths, setPaths] = useState<string[]>(Array.isArray(initial) ? initial : initial ? [initial] : []);
  const [previews, setPreviews] = useState<Record<string, string>>(initialUrl ?? {});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setBusy(true); setErr(null);
    const supabase = createClient();
    const added: string[] = [];
    for (const f of files) {
      if (f.size > 100 * 1024 * 1024) { setErr("max 100 MB"); continue; }
      const ext = (f.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${orgId}/${folder}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("media").upload(path, f, { contentType: f.type, upsert: false });
      if (error) { setErr(error.message); continue; }
      added.push(path);
      setPreviews((p) => ({ ...p, [path]: URL.createObjectURL(f) }));
    }
    setPaths((p) => (multiple ? [...p, ...added] : added.slice(-1)));
    setBusy(false);
    e.target.value = "";
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {paths.map((p) => (
          <div key={p} className="relative">
            {previews[p] && !p.match(/\.(mp4|mov|pdf)$/) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previews[p]} alt="" className="h-24 w-24 rounded-md border border-border object-cover" />
            ) : <div className="flex h-24 w-24 items-center justify-center rounded-md border border-border text-xs">{p.split(".").pop()}</div>}
            <button type="button" aria-label="remove" onClick={() => setPaths((x) => x.filter((y) => y !== p))}
              className="absolute -right-2 -top-2 h-7 w-7 rounded-full bg-nok text-white">×</button>
            <input type="hidden" name={name} value={p} />
          </div>
        ))}
      </div>
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-dashed border-border px-4 font-semibold hover:border-brand">
        {busy ? "…" : label}
        <input type="file" accept={accept} multiple={multiple} onChange={onChange} className="sr-only" disabled={busy} />
      </label>
      {!paths.length && <input type="hidden" name={name} value="" />}
      {err && <p className="text-sm text-nok">{err}</p>}
    </div>
  );
}

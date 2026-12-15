"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Media = { path: string; type: "image" | "video" | "file"; caption?: string };
/** Upload + reorder-free list of media items for a step (stored in private bucket under org folder). */
export function MediaList({ orgId, urls, media, onChange, label, accept = "image/*,video/*" }: {
  orgId: string; urls: Record<string, string>; media: Media[]; onChange: (m: Media[]) => void; label: string; accept?: string;
}) {
  const [local, setLocal] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setBusy(true);
    const supabase = createClient();
    const added: Media[] = [];
    for (const f of files) {
      const ext = (f.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${orgId}/instructions/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("media").upload(path, f, { contentType: f.type });
      if (!error) { added.push({ path, type: f.type.startsWith("video") ? "video" : f.type.startsWith("image") ? "image" : "file" }); setLocal((l) => ({ ...l, [path]: URL.createObjectURL(f) })); }
    }
    onChange([...media, ...added]);
    setBusy(false);
    e.target.value = "";
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {media.map((m) => {
        const src = local[m.path] ?? urls[m.path];
        return (
          <div key={m.path} className="relative">
            {m.type === "image" && src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" className="h-20 w-20 rounded-md border border-border object-cover" />
            ) : <div className="flex h-20 w-20 items-center justify-center rounded-md border border-border text-xs">{m.type}</div>}
            <button type="button" className="absolute -right-2 -top-2 h-7 w-7 rounded-full bg-nok text-white" onClick={() => onChange(media.filter((x) => x.path !== m.path))}>×</button>
          </div>
        );
      })}
      <label className="inline-flex h-20 min-w-20 cursor-pointer items-center justify-center rounded-md border border-dashed border-border px-2 text-sm font-semibold hover:border-brand">
        {busy ? "…" : `+ ${label}`}<input type="file" multiple accept={accept} className="sr-only" onChange={upload} disabled={busy} />
      </label>
    </div>
  );
}

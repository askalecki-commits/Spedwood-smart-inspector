"use client";
import { useCallback, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { PhotoAnnotator, type AnnotLabels } from "./photo-annotator";

/** Downscales a camera photo to max 1600 px JPEG (smaller uploads on mobile data). */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.8));
  } catch {
    return file;
  }
}

/** Opens the camera directly (capture="environment"); with `annotate`, the photo can be marked up before use. */
export function PhotoInput({ label, onPhoto, annotate }: { label: string; onPhoto: (b: Blob) => void; annotate?: AnnotLabels }) {
  const ref = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Blob | null>(null);
  const done = useCallback((b: Blob) => { setPending(null); onPhoto(b); }, [onPhoto]);
  return (
    <>
      <input ref={ref} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const b = await shrink(f); if (annotate) setPending(b); else onPhoto(b); }} />
      <button type="button" onClick={() => ref.current?.click()}
        className="inline-flex min-h-14 items-center gap-2 rounded-xl border-2 border-border bg-surface px-4 text-lg font-semibold">
        <Camera className="h-6 w-6" aria-hidden /> {label}
      </button>
      {pending && annotate && <PhotoAnnotator photo={pending} labels={annotate} onDone={done} />}
    </>
  );
}

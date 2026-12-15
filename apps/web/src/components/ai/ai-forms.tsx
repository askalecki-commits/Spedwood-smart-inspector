"use client";
import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";

function Submit({ label, working }: { label: string; working: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending} className="w-full">{pending ? working : `✨ ${label}`}</Button>;
}

async function shrink(file: File, max = 1280): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

/** Form wrapper for AI actions: pending state, optional confirmation, optional photos (downscaled in the browser). */
export function AiForm({ action, label, working, confirmText, photosLabel, children }: {
  action: (fd: FormData) => Promise<void>; label: string; working: string; confirmText?: string; photosLabel?: string; children: ReactNode;
}) {
  const [images, setImages] = useState<string[]>([]);
  return (
    <form action={action} className="space-y-3" onSubmit={(e) => { if (confirmText && !window.confirm(confirmText)) e.preventDefault(); }}>
      {children}
      {photosLabel && (
        <label className="block text-sm font-semibold">{photosLabel}
          <input type="file" accept="image/*" multiple className="mt-1 block w-full text-sm"
            onChange={async (e) => { const files = Array.from(e.target.files ?? []).slice(0, 3); setImages(await Promise.all(files.map((f) => shrink(f)))); }} />
        </label>
      )}
      {images.length > 0 && (
        <div className="flex gap-2">{images.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={src} alt="" className="h-16 w-16 rounded object-cover" />
        ))}</div>
      )}
      {images.map((src, i) => <input key={i} type="hidden" name="images" value={src} />)}
      <Submit label={label} working={working} />
    </form>
  );
}

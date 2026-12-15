"use client";
import { useRef } from "react";

export function SignaturePad({ onChange, clearText }: { onChange: (b: Blob | null) => void; clearText: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const dirty = useRef(false);
  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) * (e.currentTarget.width / r.width), (e.clientY - r.top) * (e.currentTarget.height / r.height)] as const;
  };
  const ctx = () => {
    const c = canvas.current!.getContext("2d")!;
    c.lineWidth = 3; c.lineCap = "round"; c.strokeStyle = "#000";
    return c;
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (dirty.current) canvas.current!.toBlob((b) => onChange(b), "image/png");
  };
  return (
    <div>
      <canvas ref={canvas} width={600} height={220} className="w-full touch-none rounded-lg border border-border bg-white"
        onPointerDown={(e) => { drawing.current = true; dirty.current = true; const [x, y] = pos(e); const c = ctx(); c.beginPath(); c.moveTo(x, y); }}
        onPointerMove={(e) => { if (!drawing.current) return; const [x, y] = pos(e); const c = ctx(); c.lineTo(x, y); c.stroke(); }}
        onPointerUp={end} onPointerLeave={end} />
      <button type="button" className="mt-1 text-sm underline"
        onClick={() => { const c = canvas.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); dirty.current = false; onChange(null); }}>{clearText}</button>
    </div>
  );
}

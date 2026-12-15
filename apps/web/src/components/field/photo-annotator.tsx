"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowUpRight, Circle, Hash, Square, Type, Undo2 } from "lucide-react";
import { drawShape, type Shape, type Tool } from "@/lib/annotate";

export type AnnotLabels = {
  annotTitle: string; arrow: string; rect: string; circle: string; text: string; number: string;
  undo: string; done: string; noMarks: string; textPrompt: string; annotHint: string; add: string;
};

const COLORS = ["#e02424", "#facc15", "#16a34a", "#ffffff"] as const;

/**
 * Full-screen photo markup for phones: arrows, boxes, circles, text and numbered markers.
 * The marks are burned into a new JPEG (same size as the input); "No markup" returns the original photo.
 */
export function PhotoAnnotator({ photo, labels, onDone }: { photo: Blob; labels: AnnotLabels; onDone: (b: Blob) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [tool, setTool] = useState<Tool>("arrow");
  const [color, setColor] = useState<string>(COLORS[0]);
  const [textAt, setTextAt] = useState<{ x: number; y: number } | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    createImageBitmap(photo).then((b) => alive && setImg(b)).catch(() => onDone(photo));
    return () => { alive = false; };
  }, [photo, onDone]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !img) return;
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    for (const s of draft ? [...shapes, draft] : shapes) drawShape(g, s, img.width);
  }, [img, shapes, draft]);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.current!.width, y: ((e.clientY - r.top) / r.height) * canvas.current!.height };
  };
  const down = (e: React.PointerEvent) => {
    if (!img || textAt) return;
    const p = pos(e);
    if (tool === "text") { setTextAt(p); setText(""); return; }
    if (tool === "number") {
      const n = shapes.filter((s) => s.kind === "number").length + 1;
      setShapes((s) => [...s, { kind: "number", color, x1: p.x, y1: p.y, x2: p.x, y2: p.y, n }]);
      return;
    }
    canvas.current!.setPointerCapture(e.pointerId);
    setDraft({ kind: tool, color, x1: p.x, y1: p.y, x2: p.x, y2: p.y });
  };
  const move = (e: React.PointerEvent) => { if (draft) { const p = pos(e); setDraft({ ...draft, x2: p.x, y2: p.y }); } };
  const up = () => {
    if (!draft || !img) return;
    // ignore accidental taps (shorter than ~2% of the photo)
    if (Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) > img.width * 0.02) setShapes((s) => [...s, draft]);
    setDraft(null);
  };
  const addText = () => {
    if (textAt && text.trim()) setShapes((s) => [...s, { kind: "text", color, x1: textAt.x, y1: textAt.y, x2: textAt.x, y2: textAt.y, text: text.trim().slice(0, 80) }]);
    setTextAt(null);
  };
  const finish = () => {
    if (!shapes.length) return onDone(photo);
    setBusy(true);
    canvas.current!.toBlob((b) => onDone(b ?? photo), "image/jpeg", 0.85);
  };

  const tools: [Tool, string, React.ReactNode][] = [
    ["arrow", labels.arrow, <ArrowUpRight key="a" className="h-6 w-6" aria-hidden />],
    ["rect", labels.rect, <Square key="r" className="h-6 w-6" aria-hidden />],
    ["ellipse", labels.circle, <Circle key="c" className="h-6 w-6" aria-hidden />],
    ["text", labels.text, <Type key="t" className="h-6 w-6" aria-hidden />],
    ["number", labels.number, <Hash key="n" className="h-6 w-6" aria-hidden />],
  ];

  return (
    <div role="dialog" aria-modal="true" aria-label={labels.annotTitle} className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <button type="button" onClick={() => onDone(photo)} className="min-h-11 rounded-lg px-2 underline">{labels.noMarks}</button>
        <span className="font-semibold">{labels.annotTitle}</span>
        <button type="button" onClick={finish} disabled={busy || !img} className="min-h-11 rounded-lg bg-white px-4 font-bold text-black disabled:opacity-50">{labels.done}</button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-1">
        <canvas ref={canvas} data-testid="annotate-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDraft(null)}
          className="max-h-full max-w-full touch-none select-none" style={{ touchAction: "none" }} />
      </div>
      {textAt ? (
        <form className="flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); addText(); }}>
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={labels.textPrompt} maxLength={80}
            className="min-h-12 flex-1 rounded-lg bg-white px-3 text-lg text-black" />
          <button type="submit" className="min-h-12 rounded-lg bg-white px-4 font-bold text-black">{labels.add}</button>
        </form>
      ) : (
        <div className="space-y-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <p className="text-center text-xs text-white/70">{labels.annotHint}</p>
          <div className="flex items-center justify-between gap-1">
            {tools.map(([k, label, icon]) => (
              <button key={k} type="button" aria-pressed={tool === k} aria-label={label} onClick={() => setTool(k)}
                className={clsx("flex min-h-14 flex-1 flex-col items-center justify-center rounded-lg text-[11px]", tool === k ? "bg-white text-black" : "bg-white/10")}>
                {icon}{label}
              </button>
            ))}
            <button type="button" aria-label={labels.undo} onClick={() => setShapes((s) => s.slice(0, -1))} disabled={!shapes.length}
              className="flex min-h-14 flex-1 flex-col items-center justify-center rounded-lg bg-white/10 text-[11px] disabled:opacity-40">
              <Undo2 className="h-6 w-6" aria-hidden />{labels.undo}
            </button>
          </div>
          <div className="flex justify-center gap-3">
            {COLORS.map((c) => (
              <button key={c} type="button" aria-label={c} aria-pressed={color === c} onClick={() => setColor(c)}
                className={clsx("h-10 w-10 rounded-full border-2", color === c ? "border-white ring-2 ring-white" : "border-white/40")} style={{ background: c }} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

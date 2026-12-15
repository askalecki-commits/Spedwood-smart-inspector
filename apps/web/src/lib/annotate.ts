/** Photo markup shapes, drawn onto a 2D canvas context (browser canvas or a test double). */
export type Tool = "arrow" | "rect" | "ellipse" | "text" | "number";
export type Shape = { kind: Tool; color: string; x1: number; y1: number; x2: number; y2: number; text?: string; n?: number };

type Ctx = Pick<CanvasRenderingContext2D,
  "beginPath" | "moveTo" | "lineTo" | "stroke" | "fill" | "strokeRect" | "ellipse" | "arc" | "fillText" | "strokeText" | "save" | "restore"
> & { strokeStyle: unknown; fillStyle: unknown; lineWidth: number; lineCap: CanvasLineCap; lineJoin: CanvasLineJoin; font: string; textAlign: CanvasTextAlign; textBaseline: CanvasTextBaseline };

/** Line width scales with the photo so marks look the same on any resolution. */
export const strokeFor = (width: number) => Math.max(4, Math.round(width / 150));

/** Arrow head points for a line from (x1,y1) to (x2,y2). */
export function arrowHead(s: Pick<Shape, "x1" | "y1" | "x2" | "y2">, size: number): [number, number][] {
  const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
  return [-0.45, 0.45].map((d) => [s.x2 - size * Math.cos(a + d), s.y2 - size * Math.sin(a + d)]);
}

/** Contrast colour for outlines and the number inside a marker. */
export const outlineFor = (color: string) => (/^#(fff|ffffff|facc15)$/i.test(color) ? "#000000" : "#ffffff");

export function drawShape(g: Ctx, s: Shape, width: number) {
  const lw = strokeFor(width);
  g.save();
  g.strokeStyle = s.color;
  g.fillStyle = s.color;
  g.lineWidth = lw;
  g.lineCap = "round";
  g.lineJoin = "round";
  switch (s.kind) {
    case "arrow": {
      g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); g.stroke();
      const [[ax, ay], [bx, by]] = arrowHead(s, lw * 5);
      g.beginPath(); g.moveTo(s.x2, s.y2); g.lineTo(ax, ay); g.lineTo(bx, by); g.lineTo(s.x2, s.y2); g.fill();
      break;
    }
    case "rect":
      g.strokeRect(Math.min(s.x1, s.x2), Math.min(s.y1, s.y2), Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1));
      break;
    case "ellipse":
      g.beginPath();
      g.ellipse((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, Math.abs(s.x2 - s.x1) / 2, Math.abs(s.y2 - s.y1) / 2, 0, 0, Math.PI * 2);
      g.stroke();
      break;
    case "text": {
      const size = Math.max(18, Math.round(width / 22));
      g.font = `bold ${size}px system-ui, sans-serif`;
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.strokeStyle = outlineFor(s.color);
      g.lineWidth = Math.max(3, size / 6);
      g.strokeText(s.text ?? "", s.x1, s.y1);
      g.fillText(s.text ?? "", s.x1, s.y1);
      break;
    }
    case "number": {
      const r = Math.max(14, Math.round(width / 30));
      g.beginPath(); g.arc(s.x1, s.y1, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = outlineFor(s.color); g.lineWidth = Math.max(2, r / 6); g.stroke();
      g.fillStyle = outlineFor(s.color);
      g.font = `bold ${Math.round(r * 1.2)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(String(s.n ?? ""), s.x1, s.y1 + r * 0.05);
      break;
    }
  }
  g.restore();
}

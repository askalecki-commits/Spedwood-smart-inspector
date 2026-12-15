import { describe, expect, it } from "vitest";
import { arrowHead, drawShape, outlineFor, strokeFor, type Shape } from "./annotate";

function recorder() {
  const calls: string[] = [];
  const g = new Proxy({} as Record<string, unknown>, {
    get: (o, k) => (k in o ? o[k as string] : (...a: unknown[]) => { calls.push(`${String(k)}(${a.map((x) => (typeof x === "number" ? Math.round(x) : x)).join(",")})`); }),
    set: (o, k, v) => { o[k as string] = v; calls.push(`${String(k)}=${v}`); return true; },
  });
  return { g: g as never, calls };
}

describe("photo markup", () => {
  it("scales the stroke with the photo size", () => {
    expect(strokeFor(300)).toBe(4);
    expect(strokeFor(1600)).toBe(11);
  });
  it("puts the arrow head behind the tip, on both sides of the line", () => {
    const [[ax, ay], [bx, by]] = arrowHead({ x1: 0, y1: 0, x2: 100, y2: 0 }, 20);
    expect(ax).toBeLessThan(100);
    expect(bx).toBeLessThan(100);
    expect(Math.sign(ay)).toBe(-Math.sign(by));
  });
  it("draws each tool and keeps text readable with a contrasting outline", () => {
    const base = { color: "#e02424", x1: 10, y1: 10, x2: 200, y2: 120 };
    const kinds: Shape[] = [
      { ...base, kind: "arrow" }, { ...base, kind: "rect" }, { ...base, kind: "ellipse" },
      { ...base, kind: "text", text: "Luz" }, { ...base, kind: "number", n: 2 },
    ];
    for (const s of kinds) {
      const { g, calls } = recorder();
      drawShape(g, s, 1600);
      expect(calls[0]).toBe("save()");
      expect(calls.at(-1)).toBe("restore()");
      if (s.kind === "rect") expect(calls).toContain("strokeRect(10,10,190,110)");
      if (s.kind === "text") expect(calls).toContain("fillText(Luz,10,10)");
      if (s.kind === "number") expect(calls.some((c) => c.startsWith("fillText(2,"))).toBe(true);
    }
    expect(outlineFor("#ffffff")).toBe("#000000");
    expect(outlineFor("#e02424")).toBe("#ffffff");
  });
});

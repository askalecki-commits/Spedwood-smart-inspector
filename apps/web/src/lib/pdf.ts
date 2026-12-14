import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { qrMatrix } from "@/lib/qr";

// DejaVu Sans covers Polish, Ukrainian (Cyrillic) and German characters.
const FONT_DIR = path.join(process.cwd(), "node_modules", "dejavu-fonts-ttf", "ttf");

export async function newPdf() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regular, bold] = await Promise.all([
    readFile(path.join(FONT_DIR, "DejaVuSans.ttf")),
    readFile(path.join(FONT_DIR, "DejaVuSans-Bold.ttf")),
  ]);
  const font = await doc.embedFont(regular, { subset: true });
  const fontBold = await doc.embedFont(bold, { subset: true });
  return { doc, font, fontBold };
}

export const MM = 72 / 25.4;
export const PAGE = { A4: [595.28, 841.89] as [number, number], A3: [841.89, 1190.55] as [number, number] };

/** Draws a vector QR code with its bottom-left corner at (x, y), side length `size` points. */
export function drawQr(page: PDFPage, token: string, x: number, y: number, size: number) {
  const m = qrMatrix(token);
  const cell = size / m.size;
  for (let yy = 0; yy < m.size; yy++) {
    for (let xx = 0; xx < m.size; xx++) {
      if (m.get(xx, yy)) page.drawRectangle({ x: x + xx * cell, y: y + size - (yy + 1) * cell, width: cell + 0.05, height: cell + 0.05, color: rgb(0, 0, 0) });
    }
  }
}

/** Wraps text to the given width; returns lines. */
export function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > width && line) { out.push(line); line = word; } else line = test;
    }
    out.push(line);
  }
  return out;
}

export async function embedLogo(doc: PDFDocument, bytes: Uint8Array | null, mime: string | null) {
  if (!bytes) return null;
  try {
    return mime?.includes("png") ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
  } catch {
    return null;
  }
}

import "server-only";
import QRCode from "qrcode";
import { appUrl } from "@/lib/env";

/** QR payload: only the public app URL + random token. No business data is encoded. */
export function qrPayload(token: string) {
  return `${appUrl()}/q/${token}`;
}

export function qrMatrix(token: string): { size: number; get: (x: number, y: number) => boolean } {
  const q = QRCode.create(qrPayload(token), { errorCorrectionLevel: "Q" });
  const size = q.modules.size;
  const data = q.modules.data;
  return { size, get: (x, y) => !!data[y * size + x] };
}

export async function qrPng(token: string, width = 1024) {
  return QRCode.toBuffer(qrPayload(token), { errorCorrectionLevel: "Q", width, margin: 2, type: "png" });
}

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Labelled SVG: QR + number + name + location (vector, prints sharp at any size). */
export function qrLabelSvg(token: string, title: string, subtitle: string, brand = "SPEDWOOD") {
  const m = qrMatrix(token);
  const quiet = 2;
  const n = m.size + quiet * 2;
  let path = "";
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(x, y)) path += `M${x + quiet},${y + quiet}h1v1h-1z`;
  const W = 100, qr = 80;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 120" width="${W}mm" height="120mm" font-family="DejaVu Sans, Arial, sans-serif">
  <rect width="${W}" height="120" fill="#fff"/>
  <text x="50" y="8" text-anchor="middle" font-size="6" font-weight="700" fill="#b45309">${esc(brand)}</text>
  <svg x="10" y="11" width="${qr}" height="${qr}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${path}" fill="#000"/></svg>
  <text x="50" y="100" text-anchor="middle" font-size="8" font-weight="700">${esc(title)}</text>
  <text x="50" y="110" text-anchor="middle" font-size="5">${esc(subtitle.slice(0, 60))}</text>
</svg>`;
}

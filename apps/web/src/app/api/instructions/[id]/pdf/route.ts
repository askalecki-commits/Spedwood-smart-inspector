import { NextResponse, type NextRequest } from "next/server";
import { rgb, type PDFImage, type PDFPage } from "pdf-lib";
import { getContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { contentSchema } from "@/lib/instruction";
import { newPdf, drawQr, embedLogo, MM, PAGE, wrap } from "@/lib/pdf";
import { fmtDate } from "@/lib/format";

/** Professional PDF (A4 or A3) of the published revision: logo, QR, metadata, PPE, hazards, steps with photos. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx?.org) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await params;
  const format = req.nextUrl.searchParams.get("format") === "A3" ? "A3" : "A4";
  const t = getDict(ctx.lang);
  const supabase = await createClient();
  const { data: ins } = await supabase.from("instructions")
    .select("*, departments(name), assets(inventory_no, name), responsible:profiles!instructions_responsible_user_id_fkey(full_name), organizations(name, logo_path)")
    .eq("id", id).maybeSingle();
  if (!ins?.published_revision_id) return new NextResponse("Not published", { status: 404 });
  const { data: rev } = await supabase.from("instruction_revisions")
    .select("revision_no, content, approved_at, approver:profiles!instruction_revisions_approved_by_fkey(full_name)").eq("id", ins.published_revision_id).single();
  if (!rev) return new NextResponse("Not found", { status: 404 });
  const c = contentSchema.parse(rev.content);
  const { data: qr } = await supabase.from("qr_codes").select("token").eq("entity_type", "instruction").eq("entity_id", id).eq("status", "active").maybeSingle();
  const org = ins.organizations as unknown as { name: string; logo_path: string | null };

  const { doc, font, fontBold } = await newPdf();
  async function loadImage(path: string): Promise<PDFImage | null> {
    if (!/\.(png|jpe?g)$/i.test(path)) return null; // HEIC/WebP/video are not embedded
    const { data } = await supabase.storage.from("media").download(path);
    if (!data) return null;
    const bytes = new Uint8Array(await data.arrayBuffer());
    try { return /\.png$/i.test(path) ? await doc.embedPng(bytes) : await doc.embedJpg(bytes); } catch { return null; }
  }
  let logo: PDFImage | null = null;
  if (org.logo_path) {
    const { data } = await supabase.storage.from("media").download(org.logo_path);
    if (data) logo = await embedLogo(doc, new Uint8Array(await data.arrayBuffer()), data.type);
  }

  const [W, H] = PAGE[format];
  const scale = format === "A3" ? 1.35 : 1;
  const M = 15 * MM;
  const contentW = W - 2 * M;
  const fs = 10 * scale;
  const brand = rgb(0.71, 0.33, 0.04);
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const brandName = org.name.replace(/\s*\[DEMO\]/, "");

  const header = (p: PDFPage) => {
    const top = H - M;
    if (logo) { const h = 12 * MM * scale; p.drawImage(logo, { x: M, y: top - h, width: (logo.width / logo.height) * h, height: h }); }
    else p.drawText(brandName, { x: M, y: top - 14 * scale, size: 14 * scale, font: fontBold, color: brand });
    const title = `${ins.doc_number} · ${t.instr.revision} ${rev.revision_no}`;
    p.drawText(title, { x: W - M - fontBold.widthOfTextAtSize(title, 9 * scale), y: top - 10 * scale, size: 9 * scale, font: fontBold });
    p.drawLine({ start: { x: M, y: top - 16 * MM * scale }, end: { x: W - M, y: top - 16 * MM * scale }, thickness: 1, color: brand });
    return top - 20 * MM * scale;
  };
  const ensure = (h: number) => { if (y - h < M + 12 * MM) { page = doc.addPage([W, H]); y = header(page); } };
  const text = (s: string, opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; indent?: number } = {}) => {
    const size = opts.size ?? fs; const f = opts.bold ? fontBold : font;
    for (const line of wrap(s, f, size, contentW - (opts.indent ?? 0))) {
      ensure(size * 1.4);
      page.drawText(line, { x: M + (opts.indent ?? 0), y: y - size, size, font: f, color: opts.color ?? rgb(0.1, 0.1, 0.1) });
      y -= size * 1.4;
    }
  };

  y = header(page);
  // title block with QR
  const qrSize = 30 * MM * scale;
  if (qr) drawQr(page, qr.token, W - M - qrSize, y - qrSize, qrSize);
  const titleLines = wrap(ins.title, fontBold, 18 * scale, contentW - qrSize - 10);
  titleLines.forEach((l) => { page.drawText(l, { x: M, y: y - 18 * scale, size: 18 * scale, font: fontBold }); y -= 18 * scale * 1.3; });
  const meta: [string, string][] = [
    [t.instr.category, t.instr.categories[ins.category as keyof typeof t.instr.categories]],
    [t.common.department, (ins.departments as unknown as { name: string } | null)?.name ?? "—"],
    [t.instr.workstation, ins.workstation ?? "—"],
    [t.common.asset, (() => { const a = ins.assets as unknown as { inventory_no: string; name: string } | null; return a ? `${a.inventory_no} ${a.name}` : "—"; })()],
    [t.common.responsible, (ins.responsible as unknown as { full_name: string } | null)?.full_name ?? "—"],
    [t.instr.approvedBy, `${(rev.approver as unknown as { full_name: string } | null)?.full_name ?? "—"}, ${fmtDate(rev.approved_at, ctx.lang)}`],
    [t.common.created, fmtDate(ins.created_at, ctx.lang)],
  ];
  y -= 4;
  meta.forEach(([k, v]) => {
    page.drawText(`${k}:`, { x: M, y: y - fs, size: fs, font: fontBold, color: rgb(0.35, 0.35, 0.35) });
    page.drawText(v.slice(0, 90), { x: M + 45 * MM * scale, y: y - fs, size: fs, font });
    y -= fs * 1.5;
  });
  y = Math.min(y, H - M - 20 * MM * scale - qrSize - 6) - 8;

  if (ins.is_demo) text(`⚠ ${t.common.demoNotice}`, { bold: true, color: rgb(0.7, 0.3, 0) });
  if (c.purpose) { y -= 6; text(t.instr.purpose, { bold: true, size: fs * 1.2 }); text(c.purpose); }
  if (c.ppe.length) { y -= 6; text(t.instr.ppe.replace(/\s*\(.*\)/, ""), { bold: true, size: fs * 1.2 }); text(c.ppe.map((p) => `• ${p}`).join("   ")); }
  if (c.hazards.length) {
    y -= 6; text(t.instr.hazards.replace(/\s*\(.*\)/, ""), { bold: true, size: fs * 1.2, color: rgb(0.7, 0.1, 0.1) });
    c.hazards.forEach((h) => text(`⚠ ${h.text}`, { bold: h.severity === "high", color: h.severity === "high" ? rgb(0.7, 0.1, 0.1) : undefined }));
  }
  c.warnings.forEach((w) => text(`⚠ ${w}`, { bold: true, color: rgb(0.7, 0.3, 0) }));
  y -= 8;
  text(t.instr.steps, { bold: true, size: fs * 1.4 });
  for (const [i, s] of c.steps.entries()) {
    y -= 6;
    ensure(40);
    page.drawCircle({ x: M + 9 * scale, y: y - 9 * scale, size: 9 * scale, color: brand });
    const n = String(i + 1);
    page.drawText(n, { x: M + 9 * scale - fontBold.widthOfTextAtSize(n, 10 * scale) / 2, y: y - 12.5 * scale, size: 10 * scale, font: fontBold, color: rgb(1, 1, 1) });
    const titleY = y;
    y -= 2;
    text(s.title, { bold: true, size: fs * 1.15, indent: 24 * scale });
    if (y > titleY - 18 * scale) y = titleY - 20 * scale;
    if (s.description) text(s.description, { indent: 24 * scale });
    if (s.warning) text(`⚠ ${s.warning}`, { bold: true, color: rgb(0.7, 0.1, 0.1), indent: 24 * scale });
    const imgs = (await Promise.all(s.media.filter((m) => m.type === "image").slice(0, 4).map((m) => loadImage(m.path)))).filter(Boolean) as PDFImage[];
    if (imgs.length) {
      const maxH = 55 * MM * scale; const gap = 6;
      const w = (contentW - 24 * scale - gap * (imgs.length - 1)) / imgs.length;
      const h = Math.min(maxH, ...imgs.map((im) => (im.height / im.width) * w));
      ensure(h + 6);
      let x = M + 24 * scale;
      imgs.forEach((im) => { const iw = Math.min(w, (im.width / im.height) * h); page.drawImage(im, { x, y: y - h, width: iw, height: h }); x += w + gap; });
      y -= h + 6;
    }
    for (const k of ["good_example", "bad_example"] as const) {
      const ex = s[k];
      if (ex?.text) text(`${k === "good_example" ? "✓ " + t.instr.goodExample : "✗ " + t.instr.badExample}: ${ex.text}`,
        { indent: 24 * scale, bold: true, color: k === "good_example" ? rgb(0.08, 0.5, 0.24) : rgb(0.7, 0.1, 0.1) });
    }
  }
  // footer on every page
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const f = `${brandName} · ${ins.doc_number} rev. ${rev.revision_no} · ${i + 1}/${pages.length}`;
    p.drawText(f, { x: M, y: M / 2, size: 7 * scale, font, color: rgb(0.4, 0.4, 0.4) });
    const ctrl = `${t.instr.published}: ${fmtDate(rev.approved_at, ctx.lang)}`;
    p.drawText(ctrl, { x: W - M - font.widthOfTextAtSize(ctrl, 7 * scale), y: M / 2, size: 7 * scale, font, color: rgb(0.4, 0.4, 0.4) });
  });
  const bytes = await doc.save();
  return new NextResponse(new Uint8Array(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${ins.doc_number}-rev${rev.revision_no}-${format}.pdf"`, "Cache-Control": "private, no-store" },
  });
}

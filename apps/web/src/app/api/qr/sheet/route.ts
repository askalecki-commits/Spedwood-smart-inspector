import { NextResponse, type NextRequest } from "next/server";
import { rgb } from "pdf-lib";
import { z } from "zod";
import { getContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { newPdf, drawQr, embedLogo, MM, PAGE, wrap } from "@/lib/pdf";

const SIZES = { s: 40, m: 60, l: 90 } as const; // QR side in mm

/** A4 label sheet (PDF) for selected QR codes: logo/brand, QR, number, name, location. Registers the print. */
export async function POST(req: NextRequest) {
  const ctx = await getContext();
  if (!ctx?.org || !ctx.perms.has("qr.manage")) return new NextResponse("Forbidden", { status: 403 });
  const fd = await req.formData();
  const parsed = z.object({ ids: z.array(z.string().uuid()).min(1).max(500), size: z.enum(["s", "m", "l"]) })
    .safeParse({ ids: fd.getAll("ids"), size: fd.get("size") ?? "m" });
  if (!parsed.success) return new NextResponse("Select at least one code", { status: 400 });
  const supabase = await createClient();
  const { data: codes } = await supabase.from("qr_codes").select("id, token, entity_type, entity_id, status")
    .in("id", parsed.data.ids).eq("org_id", ctx.org.org_id).eq("status", "active");
  if (!codes?.length) return new NextResponse("No active codes", { status: 400 });

  // labels: resolve titles + location names
  const labels = await Promise.all(codes.map(async (c) => {
    const { data } = await supabase.rpc("resolve_qr", { p_token: c.token });
    const title = data?.[0]?.title ?? "";
    let loc = "";
    if (c.entity_type === "control_point") {
      const { data: cp } = await supabase.from("control_points").select("locations(name)").eq("id", c.entity_id).single();
      loc = (cp?.locations as unknown as { name: string } | null)?.name ?? "";
    } else if (c.entity_type === "asset") {
      const { data: a } = await supabase.from("assets").select("locations(name)").eq("id", c.entity_id).single();
      loc = (a?.locations as unknown as { name: string } | null)?.name ?? "";
    }
    const [code, ...rest] = title.split(" – ");
    return { token: c.token, code, name: rest.join(" – "), loc };
  }));

  const { data: org } = await supabase.from("organizations").select("name, logo_path").eq("id", ctx.org.org_id).single();
  let logoBytes: Uint8Array | null = null; let logoMime: string | null = null;
  if (org?.logo_path) {
    const { data: blob } = await supabase.storage.from("media").download(org.logo_path);
    if (blob) { logoBytes = new Uint8Array(await blob.arrayBuffer()); logoMime = blob.type; }
  }
  const { doc, font, fontBold } = await newPdf();
  const logo = await embedLogo(doc, logoBytes, logoMime);
  const qrSide = SIZES[parsed.data.size] * MM;
  const labelW = qrSide + 10 * MM, labelH = qrSide + 26 * MM;
  const [pw, ph] = PAGE.A4;
  const margin = 10 * MM;
  const cols = Math.max(1, Math.floor((pw - 2 * margin) / labelW));
  const rows = Math.max(1, Math.floor((ph - 2 * margin) / labelH));
  const brand = (org?.name ?? "SPEDWOOD").replace(/\s*\[DEMO\]/, "");
  let page = doc.addPage(PAGE.A4);
  labels.forEach((l, i) => {
    const slot = i % (cols * rows);
    if (i > 0 && slot === 0) page = doc.addPage(PAGE.A4);
    const cx = margin + (slot % cols) * labelW;
    const cy = ph - margin - (Math.floor(slot / cols) + 1) * labelH;
    page.drawRectangle({ x: cx + 1, y: cy + 1, width: labelW - 2, height: labelH - 2, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.5, borderDashArray: [3, 3] });
    const top = cy + labelH - 4 * MM;
    if (logo) {
      const h = 6 * MM; const w = (logo.width / logo.height) * h;
      page.drawImage(logo, { x: cx + (labelW - w) / 2, y: top - h, width: w, height: h });
    } else {
      const s = 8; const w = fontBold.widthOfTextAtSize(brand, s);
      page.drawText(brand, { x: cx + (labelW - w) / 2, y: top - s, size: s, font: fontBold, color: rgb(0.7, 0.33, 0.04) });
    }
    drawQr(page, l.token, cx + 5 * MM, cy + 16 * MM, qrSide);
    const s1 = Math.min(12, qrSide / 10);
    const w1 = fontBold.widthOfTextAtSize(l.code, s1);
    page.drawText(l.code, { x: cx + (labelW - w1) / 2, y: cy + 11 * MM, size: s1, font: fontBold });
    const s2 = Math.min(7.5, qrSide / 16);
    wrap(`${l.name}${l.loc ? " · " + l.loc : ""}`, font, s2, labelW - 6 * MM).slice(0, 2).forEach((line, k) => {
      const w = font.widthOfTextAtSize(line, s2);
      page.drawText(line, { x: cx + (labelW - w) / 2, y: cy + 7 * MM - k * (s2 + 2), size: s2, font });
    });
  });
  const bytes = await doc.save();
  await supabase.rpc("mark_qr_printed", { p_ids: codes.map((c) => c.id) });
  return new NextResponse(new Uint8Array(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="qr-labels.pdf"` },
  });
}

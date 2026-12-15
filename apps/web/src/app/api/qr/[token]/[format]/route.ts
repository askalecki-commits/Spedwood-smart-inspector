import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { qrLabelSvg, qrPng } from "@/lib/qr";

/** PNG (raw code) or SVG (label with number/name). Requires a signed-in member (RLS on qr_codes). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string; format: string }> }) {
  const { token, format } = await params;
  const supabase = await createClient();
  const { data: rows } = await supabase.rpc("resolve_qr", { p_token: token });
  const qr = rows?.[0];
  if (!qr) return new NextResponse("Not found", { status: 404 });
  const code = (qr.title ?? "").split(" – ")[0] || "QR";
  const name = (qr.title ?? "").split(" – ").slice(1).join(" – ");
  if (format === "png") {
    const buf = await qrPng(token);
    return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="${code}.png"`, "Cache-Control": "private, max-age=300" } });
  }
  if (format === "svg") {
    const { data: org } = await supabase.from("organizations").select("name").eq("id", qr.org_id).single();
    const svg = qrLabelSvg(token, code, name, org?.name?.replace(/\s*\[DEMO\]/, "") ?? "SPEDWOOD");
    return new NextResponse(svg, { headers: { "Content-Type": "image/svg+xml", "Content-Disposition": `inline; filename="${code}.svg"`, "Cache-Control": "private, max-age=300" } });
  }
  return new NextResponse("Unsupported format", { status: 400 });
}

import { NextResponse, type NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { rgb, type PDFImage, type PDFPage } from "pdf-lib";
import { getContext } from "@/lib/auth";
import { getDict, type Dict } from "@/lib/i18n";
import { loadReport } from "@/lib/reports-server";
import { fmtTs, issueTable, pareto, pct, summaryRows, toCsv, walkTable, type Report } from "@/lib/reports";
import { embedLogo, newPdf, MM, PAGE, wrap } from "@/lib/pdf";

export const maxDuration = 60;

function file(body: BodyInit, type: string, name: string) {
  return new NextResponse(body, { headers: { "Content-Type": type, "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}

/** Report export: CSV (walks or issues), Excel workbook, PDF summary. Same data and permissions as /reports. */
export async function GET(req: NextRequest) {
  const ctx = await getContext();
  if (!ctx?.org) return new NextResponse("Unauthorized", { status: 401 });
  if (!ctx.perms.has("reports.view")) return new NextResponse("Forbidden", { status: 403 });
  const t = getDict(ctx.lang);
  const q = req.nextUrl.searchParams;
  const data = await loadReport(ctx, { from: q.get("from"), to: q.get("to"), dept: q.get("dept") });
  if (data.error || !data.report) return new NextResponse(data.error ?? "error", { status: 400 });
  const { report: r, period, tz } = data;
  const base = `raport_${period.from}_${period.to}`;
  const format = q.get("format");

  if (format === "csv") {
    const tbl = q.get("table") === "issues" ? issueTable(r, t, tz) : walkTable(r, t, tz);
    return file(toCsv([tbl.head, ...tbl.rows]), "text/csv; charset=utf-8", `${base}_${q.get("table") === "issues" ? "dzialania" : "obchody"}.csv`);
  }
  if (format === "xlsx") {
    const buf = await workbook(r, t, tz, `${period.from} – ${period.to}`, data.org.name);
    return file(new Uint8Array(buf), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `${base}.xlsx`);
  }
  if (format === "pdf") {
    let logo: { bytes: Uint8Array; type: string } | null = null;
    if (data.org.logo_path) {
      const { data: blob } = await data.supabase.storage.from("media").download(data.org.logo_path);
      if (blob) logo = { bytes: new Uint8Array(await blob.arrayBuffer()), type: blob.type };
    }
    const bytes = await pdf(r, t, tz, `${period.from} – ${period.to}`, data.org.name, logo);
    return file(new Uint8Array(bytes), "application/pdf", `${base}.pdf`);
  }
  return new NextResponse("Unknown format", { status: 400 });
}

async function workbook(r: Report, t: Dict, tz: string, period: string, orgName: string) {
  const d = t.reports;
  const wb = new ExcelJS.Workbook();
  wb.creator = "SPEDWOOD Smart Inspector";
  const safe = (n: string) => n.replace(/[*?:\\/[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31);
  const sheet = (name: string, head: string[], rows: (string | number | null)[][], widths: number[]) => {
    const ws = wb.addWorksheet(safe(name));
    ws.addRow(head).font = { bold: true };
    rows.forEach((row) => ws.addRow(row));
    ws.columns.forEach((c, i) => { c.width = widths[i] ?? 16; });
    ws.views = [{ state: "frozen", ySplit: 1 }];
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: head.length } };
    return ws;
  };
  const sum = wb.addWorksheet(safe(d.title));
  sum.addRow([orgName]).font = { bold: true, size: 14 };
  sum.addRow([d.period, period]);
  sum.addRow([d.generated, fmtTs(new Date().toISOString(), tz)]);
  sum.addRow([]);
  summaryRows(r, t).forEach((row) => sum.addRow(row));
  sum.getColumn(1).width = 42; sum.getColumn(2).width = 18;
  sheet(d.paretoPoints, [d.point, t.common.name, d.count, `${d.cumulative} (%)`], pareto(r.pareto_points).map((p) => [p.code, p.name, p.nok, p.cum]), [12, 40, 10, 18]);
  sheet(d.paretoDepts, [d.department, d.count, `${d.cumulative} (%)`], pareto(r.pareto_departments).map((p) => [p.name, p.nok, p.cum]), [30, 10, 18]);
  sheet(d.weekly, [d.week, d.checks, d.nok, `${d.nokRate} (%)`], r.weekly.map((w) => [w.week, w.results, w.nok, pct(w.nok, w.results)]), [14, 12, 12, 14]);
  const w = walkTable(r, t, tz);
  sheet(d.walkList, w.head, w.rows.map((row) => row.map((c) => c as string | number)), [36, 16, 18, 18, 10, 8, 10, 24]);
  const i = issueTable(r, t, tz);
  sheet(d.issueList, i.head, i.rows.map((row) => row.map((c) => c as string | number)), [16, 40, 12, 14, 10, 22, 18, 18, 18, 10]);
  return wb.xlsx.writeBuffer();
}

async function pdf(r: Report, t: Dict, tz: string, period: string, orgName: string, logoFile: { bytes: Uint8Array; type: string } | null) {
  const d = t.reports;
  const { doc, font, fontBold } = await newPdf();
  const [W, H] = PAGE.A4;
  const M = 15 * MM;
  const logo: PDFImage | null = logoFile ? await embedLogo(doc, logoFile.bytes, logoFile.type) : null;
  const dark = rgb(0.1, 0.1, 0.1), muted = rgb(0.4, 0.4, 0.4), line = rgb(0.85, 0.85, 0.85), bar = rgb(0.75, 0.16, 0.16);
  let page: PDFPage;
  let y = 0;
  const header = () => {
    page = doc.addPage([W, H]);
    y = H - M;
    if (logo) { const s = Math.min(36 / logo.height, 110 / logo.width); page.drawImage(logo, { x: M, y: y - logo.height * s, width: logo.width * s, height: logo.height * s }); }
    else page.drawText(orgName, { x: M, y: y - 14, size: 14, font: fontBold, color: dark });
    const right = `${d.title} · ${period}`;
    page.drawText(right, { x: W - M - fontBold.widthOfTextAtSize(right, 9), y: y - 10, size: 9, font: fontBold, color: dark });
    y -= 46;
    page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.6, color: line });
  };
  const ensure = (h: number) => { if (y - h < M + 14) header(); };
  const heading = (s: string) => { ensure(30); y -= 8; page.drawText(s, { x: M, y: y - 13, size: 13, font: fontBold, color: dark }); y -= 22; };
  const table = (head: string[], rows: (string | number)[][], widths: number[]) => {
    const fs = 8.5;
    const row = (cells: (string | number)[], bold: boolean) => {
      ensure(14);
      let x = M;
      cells.forEach((c, k) => {
        const f = bold ? fontBold : font;
        let s = String(c ?? "");
        while (s && f.widthOfTextAtSize(s, fs) > widths[k] - 4) s = s.slice(0, -2) + "…";
        page.drawText(s, { x, y: y - fs - 2, size: fs, font: f, color: bold ? dark : rgb(0.15, 0.15, 0.15) });
        x += widths[k];
      });
      y -= 13;
      page.drawLine({ start: { x: M, y: y + 1 }, end: { x: M + widths.reduce((a, b) => a + b, 0), y: y + 1 }, thickness: 0.3, color: line });
    };
    row(head, true);
    rows.forEach((rr) => row(rr, false));
  };

  header();
  page!.drawText(d.title, { x: M, y: y - 20, size: 20, font: fontBold, color: dark });
  y -= 30;
  page!.drawText(`${orgName} · ${d.period}: ${period} · ${d.generated}: ${fmtTs(new Date().toISOString(), tz)}`, { x: M, y: y - 9, size: 9, font, color: muted });
  y -= 22;

  // KPI tiles
  const closed = r.walks.total - r.walks.open;
  const tiles: [string, string][] = [
    [d.walks, String(r.walks.total)], [d.completionRate, pct(r.walks.completed, closed) === null ? "—" : `${pct(r.walks.completed, closed)}%`],
    [d.missed, String(r.walks.missed)], [d.nok, String(r.results.nok)],
    [d.stillOpen, String(r.issues.still_open)], [d.overdue, String(r.issues.overdue)],
  ];
  const tw = (W - 2 * M - 5 * 6) / 6;
  tiles.forEach(([label, value], k) => {
    const x = M + k * (tw + 6);
    page!.drawRectangle({ x, y: y - 46, width: tw, height: 46, borderColor: line, borderWidth: 0.8 });
    page!.drawText(value, { x: x + 6, y: y - 24, size: 16, font: fontBold, color: dark });
    wrap(label, font, 7, tw - 10).slice(0, 2).forEach((l, i) => page!.drawText(l, { x: x + 6, y: y - 34 - i * 8, size: 7, font, color: muted }));
  });
  y -= 60;

  heading(d.paretoPoints);
  const pts = pareto(r.pareto_points).slice(0, 10);
  if (!pts.length) { page!.drawText("—", { x: M, y: y - 10, size: 10, font }); y -= 16; }
  const max = Math.max(1, ...pts.map((p) => p.nok));
  pts.forEach((p) => {
    ensure(16);
    const label = `${p.code} ${p.name}`;
    let s = label; while (font.widthOfTextAtSize(s, 8.5) > 170) s = s.slice(0, -2) + "…";
    page.drawText(s, { x: M, y: y - 10, size: 8.5, font, color: dark });
    const bw = ((W - 2 * M - 260) * p.nok) / max;
    page.drawRectangle({ x: M + 175, y: y - 12, width: Math.max(2, bw), height: 10, color: bar });
    page.drawText(`${p.nok}  (${p.cum}%)`, { x: M + 180 + bw, y: y - 10, size: 8.5, font, color: dark });
    y -= 15;
  });

  heading(d.paretoDepts);
  table([d.department, d.count, `${d.cumulative} (%)`], pareto(r.pareto_departments).map((p) => [p.name, p.nok, p.cum]), [250, 80, 100]);

  heading(`${d.weekly}: ${d.nokRate}`);
  table([d.week, d.checks, d.nok, `${d.nokRate} (%)`], r.weekly.map((w) => [w.week, w.results, w.nok, pct(w.nok, w.results) ?? "—"]), [110, 90, 90, 110]);

  heading(d.issues);
  table(summaryRows(r, t).slice(11).map(([k]) => k), [summaryRows(r, t).slice(11).map(([, v]) => v)], [80, 80, 80, 80, 80, 110]);

  const open = r.issue_list.filter((i) => ["open", "in_progress"].includes(i.status));
  if (open.length) {
    heading(`${d.stillOpen} (${open.length})`);
    const it = issueTable({ ...r, issue_list: open.slice(0, 60) }, t, tz);
    table([it.head[0], it.head[1], it.head[2], it.head[4], it.head[5], it.head[7]], it.rows.map((x) => [x[0], x[1], x[2], x[4], x[5], x[7]] as (string | number)[]), [70, 170, 55, 50, 95, 75]);
  }

  // page numbers
  const pages = doc.getPages();
  pages.forEach((p, k) => {
    const s = `${k + 1} / ${pages.length}`;
    p.drawText(s, { x: W - M - font.widthOfTextAtSize(s, 8), y: M - 4, size: 8, font, color: muted });
    p.drawText("SPEDWOOD Smart Inspector", { x: M, y: M - 4, size: 8, font, color: muted });
  });
  return doc.save();
}

#!/usr/bin/env node
/**
 * End-to-end check against a running LOCAL stack (supabase start + web app on APP_URL).
 * Requires the demo seed and demo users (scripts/create-demo-users.mjs).
 *
 *   SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=... DEMO_PASSWORD=... \
 *   APP_URL=http://localhost:3000 node scripts/e2e-local.mjs
 *
 * Flow: manager creates an ad-hoc walk -> worker downloads the offline bundle -> worker syncs
 * OK + NOK results (NOK with photo uploaded to storage) twice (idempotency) -> walk completes ->
 * nonconformity is auto-created -> instruction goes through the four-eyes workflow -> PDF/QR
 * endpoints and every panel page render for the manager; worker is refused admin pages.
 */
const API = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY;
const PW = process.env.DEMO_PASSWORD;
const APP = process.env.APP_URL ?? "http://localhost:3000";
const DOMAIN = process.env.DEMO_EMAIL_DOMAIN ?? "demo.spedwood.local";
const ORG = "5e0d0000-0000-4000-8000-000000000001";
// auth cookie name used by supabase-js for this API address (sb-<first host label>-auth-token)
const COOKIE = `sb-${new URL(API).hostname.split(".")[0]}-auth-token`;
if (!ANON || !PW) { console.error("Set SUPABASE_ANON_KEY and DEMO_PASSWORD."); process.exit(1); }

let failures = 0;
const check = (name, cond, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!cond) failures++; };

async function login(role) {
  const r = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email: `${role.replace(/_/g, ".")}@${DOMAIN}`, password: PW }) });
  const s = await r.json();
  if (!s.access_token) throw new Error(`login ${role}: ${JSON.stringify(s)}`);
  const h = { apikey: ANON, Authorization: `Bearer ${s.access_token}` };
  const val = "base64-" + Buffer.from(JSON.stringify(s)).toString("base64url");
  const cookie = val.length > 3180 ? val.match(/.{1,3180}/g).map((c, i) => `${COOKIE}.${i}=${c}`).join("; ") : `${COOKIE}=${val}`;
  return {
    id: s.user.id, cookie,
    async rpc(fn, args) {
      const r = await fetch(`${API}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify(args) });
      const t = await r.text(); if (!r.ok) throw new Error(`${fn} ${r.status} ${t}`); return t ? JSON.parse(t) : null;
    },
    async get(q) { const r = await fetch(`${API}/rest/v1/${q}`, { headers: h }); const t = await r.text(); if (!r.ok) throw new Error(`${q} ${r.status} ${t}`); return JSON.parse(t); },
    async upload(path, bytes, type) {
      const r = await fetch(`${API}/storage/v1/object/media/${path}`, { method: "POST", headers: { ...h, "Content-Type": type }, body: bytes });
      return r.ok;
    },
    async page(p) { const r = await fetch(APP + p, { headers: { cookie }, redirect: "manual" }); return { status: r.status, location: r.headers.get("location"), type: r.headers.get("content-type"), body: Buffer.from(await r.arrayBuffer()) }; },
  };
}

function answersFor(cp, randomIds) {
  return cp.checklist
    .filter((i) => !i.in_random_pool || randomIds.includes(i.id))
    .filter((i) => !i.condition)
    .map((i) => {
      switch (i.item_type) {
        case "yes_no": return { item_id: i.id, value: true };
        case "ok_nok": return { item_id: i.id, value: "ok" };
        case "rating": return { item_id: i.id, value: i.max_value ?? 5 };
        case "number": case "temperature": case "pressure": case "dimension":
          return { item_id: i.id, value: i.min_value != null && i.max_value != null ? (Number(i.min_value) + Number(i.max_value)) / 2 : i.min_value ?? i.max_value ?? 1 };
        case "single_choice": return { item_id: i.id, value: i.options?.[0] ?? "x" };
        case "multi_choice": return { item_id: i.id, value: i.options?.slice(0, 1) ?? ["x"] };
        case "date": return { item_id: i.id, value: new Date().toISOString().slice(0, 10) };
        default: return { item_id: i.id, value: "e2e" };
      }
    });
}
// 1x1 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

const mgr = await login("production_manager");
const worker = await login("worker");
const hse = await login("hse_specialist");
const quality = await login("quality_specialist");
const admin = await login("company_admin");

// --- walk: ad-hoc, assigned to the worker, due now -------------------------------------------
const [tpl] = await mgr.get(`walk_templates?select=id,name&org_id=eq.${ORG}&active=eq.true&order=name&limit=1`);
const now = Date.now();
const walkId = await mgr.rpc("create_adhoc_walk", { p_template_id: tpl.id, p_assignee: worker.id,
  p_due_start: new Date(now - 60_000).toISOString(), p_due_end: new Date(now + 3_600_000).toISOString(), p_note: "E2E" });
check("manager creates ad-hoc walk", !!walkId);

const bundle = await worker.rpc("my_walk_bundle", { p_org: ORG, p_hours_ahead: 24 });
const walk = bundle.walks.find((w) => w.id === walkId);
check("worker bundle contains the walk", !!walk);
const cps = Object.fromEntries(bundle.control_points.map((c) => [c.id, c]));
check("bundle contains checklist + QR tokens for every point", walk.points.every((p) => cps[p.control_point_id]?.qr_tokens?.length > 0));

const photoPath = `${ORG}/walks/${walkId}/e2e-${now}.png`;
check("worker uploads NOK photo to own org folder", await worker.upload(photoPath, PNG, "image/png"));
check("worker cannot upload to another org folder", !(await worker.upload(`00000000-0000-4000-8000-000000000000/x-${now}.png`, PNG, "image/png")));

// realistic timing: points 40 s apart, 30 s each (anti-fraud thresholds)
let t = now - 30 * 60_000;
const results = walk.points.map((p, idx) => {
  const cp = cps[p.control_point_id];
  const start = t; t += 30_000; const end = t; t += 40_000;
  const nok = idx === 1;
  return {
    client_uuid: crypto.randomUUID(), control_point_id: cp.id, qr_token: cp.qr_tokens[0], scan_method: "camera",
    scanned_at: new Date(start).toISOString(), started_at: new Date(start).toISOString(), finished_at: new Date(end).toISOString(),
    status: nok ? "nok" : "ok", comment: nok ? "E2E: uszkodzona osłona" : null, photo_paths: nok ? [photoPath] : [],
    answers: answersFor(cp, walk.random_items?.[cp.id] ?? []),
  };
});
const payload = { walk_id: walkId, device_id: "e2e-device", platform: "android", app_version: "e2e", pending_items: 0, results, finish: true,
  completed_at: new Date(t).toISOString() };
const r1 = await worker.rpc("sync_walk", { p: payload });
check("sync accepted all results", r1.accepted?.length === results.length, JSON.stringify(r1.rejected ?? []).slice(0, 300));
const r2 = await worker.rpc("sync_walk", { p: payload });
check("re-sync is idempotent (no duplicates)", r2.accepted?.length === results.length && (r2.rejected ?? []).length === 0);
const [w2] = await mgr.get(`walks?select=status,flags,nok_count&id=eq.${walkId}`);
check("walk completed", w2.status === "completed", JSON.stringify(w2));
const issues = await mgr.get(`issues?select=id,number,status&org_id=eq.${ORG}&walk_id=eq.${walkId}`);
check("NOK auto-created a nonconformity", issues.length === 1, issues[0]?.number);

// --- instruction four-eyes workflow ----------------------------------------------------------
const [ins] = await quality.get(`instructions?select=id,doc_number,category,published_revision_id&org_id=eq.${ORG}&category=eq.hse&limit=1`);
let pdfInstructionId = ins?.id;
if (ins && !ins.published_revision_id) {
  const [rev] = await quality.get(`instruction_revisions?select=id,status&instruction_id=eq.${ins.id}&order=revision_no.desc&limit=1`);
  if (rev.status === "draft" || rev.status === "rejected") await quality.rpc("submit_instruction_revision", { p_revision_id: rev.id });
  let selfApproveBlocked = false;
  try { await quality.rpc("approve_instruction_revision", { p_revision_id: rev.id }); } catch { selfApproveBlocked = true; }
  check("HSE instruction cannot be approved by its submitter (four-eyes)", selfApproveBlocked);
  await hse.rpc("approve_instruction_revision", { p_revision_id: rev.id, p_note: "E2E" });
  const [after] = await mgr.get(`instructions?select=published_revision_id,status&id=eq.${ins.id}`);
  check("second person approves -> published", !!after.published_revision_id, after.status);
}

// --- web pages -------------------------------------------------------------------------------
const pdf = await mgr.page(`/api/instructions/${pdfInstructionId}/pdf`);
check("instruction PDF renders", pdf.status === 200 && pdf.body.subarray(0, 5).toString() === "%PDF-", `${pdf.status} ${pdf.type}`);
const [qr] = await mgr.get(`qr_codes?select=id,token&org_id=eq.${ORG}&status=eq.active&entity_type=eq.control_point&limit=3`);
const png = await mgr.page(`/api/qr/${qr.token}/png`);
check("QR PNG renders", png.status === 200 && png.type?.includes("image/png"));
const q = await mgr.page(`/q/${qr.token}`);
check("QR resolver redirects member to object", q.status === 307 || q.status === 200, `${q.status} ${q.location ?? ""}`);

const sheet = await fetch(`${APP}/api/qr/sheet`, { method: "POST", headers: { cookie: mgr.cookie, "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams([["ids", qr.id], ["size", "m"]]), redirect: "manual" });
const sheetBody = Buffer.from(await sheet.arrayBuffer());
check("QR label sheet PDF renders", sheet.status === 200 && sheetBody.subarray(0, 5).toString() === "%PDF-", String(sheet.status));

const pages = ["/dashboard", "/walks", `/walks/${walkId}`, "/walk-templates", "/schedules", "/control-points", "/checklists", "/instructions",
  `/instructions/${pdfInstructionId}`, "/qr", "/issues", `/issues/${issues[0]?.id}`, "/structure", "/settings", "/notifications"];
for (const p of pages) {
  const r = await mgr.page(p);
  const html = r.body.toString();
  check(`manager GET ${p}`, r.status === 200 && !/Application error|NEXT_HTTP_ERROR/.test(html), String(r.status));
}
for (const p of ["/users", "/audit", "/structure?tab=teams"]) {
  const r = await admin.page(p);
  check(`admin GET ${p}`, r.status === 200 && !/Application error|NEXT_HTTP_ERROR/.test(r.body.toString()), String(r.status));
}
for (const p of ["/users", "/audit", "/settings?x"]) {
  const r = await worker.page(p);
  if (p.startsWith("/settings")) { check(`worker can open own settings`, r.status === 200); continue; }
  check(`worker refused ${p}`, r.status === 307 && r.location?.includes("/forbidden"), `${r.status} ${r.location ?? ""}`);
}

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed");
process.exit(failures ? 1 : 0);

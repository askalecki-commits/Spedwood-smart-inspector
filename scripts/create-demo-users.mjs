#!/usr/bin/env node
/**
 * Creates demo accounts (one per role) in the DEMO organization.
 * No credentials are stored in the repository: everything comes from environment variables.
 *
 *   SUPABASE_URL=http://127.0.0.1:54321 \
 *   SUPABASE_SERVICE_ROLE_KEY=... \
 *   DEMO_PASSWORD='<min. 12 chars>' \
 *   DEMO_EMAIL_DOMAIN=demo.spedwood.local \
 *   node scripts/create-demo-users.mjs
 *
 * Idempotent: existing users are reused, memberships are upserted.
 * Never run against production with a weak or shared password.
 */
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_PASSWORD;
const domain = process.env.DEMO_EMAIL_DOMAIN ?? "demo.spedwood.local";
const DEMO_ORG = "5e0d0000-0000-4000-8000-000000000001";

if (!url || !key) { console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."); process.exit(1); }
if (!password || password.length < 12) { console.error("Set DEMO_PASSWORD (at least 12 characters)."); process.exit(1); }

const USERS = [
  ["super_admin", "Anna Admin (DEMO)"],
  ["company_admin", "Barbara Administrator (DEMO)"],
  ["operations_director", "Piotr Dyrektor (DEMO)"],
  ["production_manager", "Marek Kierownik (DEMO)"],
  ["maintenance_manager", "Tomasz Utrzymanie (DEMO)"],
  ["hse_specialist", "Ewa BHP (DEMO)"],
  ["quality_specialist", "Jan Jakość (DEMO)"],
  ["auditor", "Olga Audytor (DEMO)"],
  ["shift_leader", "Krzysztof Lider (DEMO)"],
  ["worker", "Adam Pracownik (DEMO)"],
  ["read_only", "Robert Podgląd (DEMO)"],
];

const h = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

async function api(path, init = {}) {
  const r = await fetch(url + path, { ...init, headers: { ...h, ...(init.headers ?? {}) } });
  const text = await r.text();
  const body = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(`${init.method ?? "GET"} ${path} -> ${r.status}: ${text}`);
  return body;
}

async function findUser(email) {
  for (let page = 1; page < 50; page++) {
    const { users } = await api(`/auth/v1/admin/users?page=${page}&per_page=200`);
    const u = users.find((x) => x.email === email);
    if (u) return u;
    if (users.length < 200) return null;
  }
  return null;
}

for (const [role, name] of USERS) {
  const email = `${role.replace(/_/g, ".")}@${domain}`;
  let user = await findUser(email);
  if (!user) {
    user = await api("/auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: name } }) });
  }
  await api(`/rest/v1/profiles?id=eq.${user.id}`, { method: "PATCH", body: JSON.stringify({ full_name: name }) });
  await api("/rest/v1/memberships?on_conflict=org_id,user_id", {
    method: "POST", headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ org_id: DEMO_ORG, user_id: user.id, role, active: true }),
  });
  console.log(`${role.padEnd(20)} ${email}`);
}
console.log("\nDemo accounts ready. Password: the value of DEMO_PASSWORD.");

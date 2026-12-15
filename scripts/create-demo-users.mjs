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
const DEMO_ORG = "5e0d0000-0000-4000-8000-000000000001";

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

/** Creates/updates one demo account per role in the DEMO organization. Idempotent. */
export async function createDemoUsers({ url, key, password, domain = "demo.spedwood.local", log = console.log }) {
  if (!url || !key) throw new Error("Supabase URL and admin key are required.");
  if (!password || password.length < 12) throw new Error("DEMO_PASSWORD must have at least 12 characters.");
  // New-style secret keys (sb_secret_...) go only in the apikey header; legacy service_role JWTs also as Bearer.
  const h = { apikey: key, "Content-Type": "application/json", ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }) };
  async function api(path, init = {}) {
    const r = await fetch(url.replace(/\/$/, "") + path, { ...init, headers: { ...h, ...(init.headers ?? {}) } });
    const text = await r.text();
    if (!r.ok) throw new Error(`${init.method ?? "GET"} ${path} -> ${r.status}: ${text}`);
    return text ? JSON.parse(text) : null;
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
    } else {
      // keep the password in sync with DEMO_PASSWORD
      await api(`/auth/v1/admin/users/${user.id}`, { method: "PUT", body: JSON.stringify({ password }) });
    }
    await api(`/rest/v1/profiles?id=eq.${user.id}`, { method: "PATCH", body: JSON.stringify({ full_name: name }) });
    await api("/rest/v1/memberships?on_conflict=org_id,user_id", {
      method: "POST", headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ org_id: DEMO_ORG, user_id: user.id, role, active: true }),
    });
    log(`${role.padEnd(20)} ${email}`);
  }
}

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
  await createDemoUsers({
    url: process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY,
    password: process.env.DEMO_PASSWORD,
    domain: process.env.DEMO_EMAIL_DOMAIN,
  }).catch((e) => { console.error(e.message); process.exit(1); });
  console.log("\nDemo accounts ready. Password: the value of DEMO_PASSWORD.");
}

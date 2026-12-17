#!/usr/bin/env node
/**
 * Copies all data of SPEDWOOD Smart Inspector from Supabase Cloud (the Vercel version) into the self-hosted stack.
 * Run through `sudo ./spedwood.sh copy-from-cloud` (tools container, after migrations).
 *
 * What is copied:
 *  - accounts: auth.users + auth.identities (password hashes included, so everyone keeps login and password),
 *  - every table of the application schema (public) – organizations, points, walks, results, issues, instructions…,
 *  - files of every storage bucket that exists here (photos, logos, instruction media) through the Storage API.
 * Only the columns that exist on both sides are copied (the Supabase Auth version may differ by a few columns).
 * The target is emptied first (public tables, accounts, file catalogue); the source is only read.
 *
 * Env: SOURCE_DB_URL, SOURCE_SUPABASE_URL, SOURCE_SECRET_KEY (cloud), ADMIN_DATABASE_URL, SUPABASE_URL,
 *      SUPABASE_SERVICE_ROLE_KEY (this server; set by docker-compose.yml).
 * Flags: --yes   do not ask before emptying a target that already has companies (organizations)
 */
import readline from "node:readline/promises";
import pg from "pg";

const env = (k) => {
  const v = process.env[k];
  if (!v) { console.error(`Missing ${k}`); process.exit(2); }
  return v;
};
const SRC_DB = env("SOURCE_DB_URL");
const SRC_API = env("SOURCE_SUPABASE_URL").replace(/\/$/, "");
const SRC_KEY = env("SOURCE_SECRET_KEY");
const DST_DB = env("ADMIN_DATABASE_URL");
const DST_API = env("SUPABASE_URL").replace(/\/$/, "");
const DST_KEY = env("SUPABASE_SERVICE_ROLE_KEY");
const YES = process.argv.includes("--yes");

/** pg client; TLS for the cloud (Supabase CA chain, encrypted without pinning), plain inside the docker network */
function client(url) {
  const u = new URL(url);
  const noSsl = u.searchParams.get("sslmode") === "disable" || ["localhost", "127.0.0.1", "db"].includes(u.hostname);
  for (const k of ["sslmode", "supa", "pgbouncer"]) u.searchParams.delete(k);
  return new pg.Client({ connectionString: u.toString(), ssl: noSsl ? false : { rejectUnauthorized: false } });
}
// New-style keys (sb_secret_…) go only in the apikey header; legacy service_role JWTs also as Bearer.
const headers = (key) => ({ apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }) });
const qi = (s) => `"${s.replace(/"/g, '""')}"`;
const log = (...a) => console.log("[copy]", ...a);

const src = client(SRC_DB);
const dst = client(DST_DB);
await src.connect();
await dst.connect();

try {
  // 1. Same schema version: the cloud must not be ahead of this server
  const versions = async (c) => new Set((await c.query("select version from supabase_migrations.schema_migrations")).rows.map((r) => r.version));
  const [sv, dv] = [await versions(src), await versions(dst)];
  const missing = [...sv].filter((v) => !dv.has(v));
  if (missing.length) throw new Error(`The cloud database has migrations this server lacks (${missing.join(", ")}). Update the code here first (./spedwood.sh update).`);

  const orgs = Number((await dst.query("select count(*) from public.organizations")).rows[0].count);
  if (orgs > 0 && !YES) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const a = await rl.question(`This server already has ${orgs} companies. They will be REPLACED by the cloud data. Type TAK to continue: `);
    rl.close();
    if (a.trim() !== "TAK") throw new Error("cancelled");
  }

  // 2. Tables and columns present on both sides
  const tablesOf = async (c, schema) => (await c.query(
    "select table_name from information_schema.tables where table_schema = $1 and table_type = 'BASE TABLE' order by 1", [schema])).rows.map((r) => r.table_name);
  const columnsOf = async (c, schema, table) => (await c.query(
    `select column_name, is_generated, identity_generation from information_schema.columns
      where table_schema = $1 and table_name = $2 order by ordinal_position`, [schema, table])).rows;

  const srcPublic = new Set(await tablesOf(src, "public"));
  const dstPublic = await tablesOf(dst, "public");
  const onlyInCloud = [...srcPublic].filter((t) => !dstPublic.includes(t));
  if (onlyInCloud.length) log(`WARNING: tables only in the cloud are skipped: ${onlyInCloud.join(", ")}`);
  const plan = [["auth", "users"], ["auth", "identities"], ...dstPublic.filter((t) => srcPublic.has(t)).map((t) => ["public", t])];

  // 3. Copy in one transaction; replica mode switches off triggers and foreign-key checks during the load
  await dst.query("begin");
  await dst.query("set local session_replication_role = replica");
  await dst.query(`truncate table auth.users cascade`);
  for (const t of dstPublic) await dst.query(`truncate table public.${qi(t)} cascade`);
  await dst.query("truncate table storage.objects cascade");

  const report = [];
  for (const [schema, table] of plan) {
    const sCols = new Set((await columnsOf(src, schema, table)).map((c) => c.column_name));
    const dCols = (await columnsOf(dst, schema, table)).filter((c) => c.is_generated !== "ALWAYS");
    const cols = dCols.filter((c) => sCols.has(c.column_name)).map((c) => c.column_name);
    const overriding = dCols.some((c) => c.identity_generation === "ALWAYS" && cols.includes(c.column_name)) ? "overriding system value" : "";
    const full = `${qi(schema)}.${qi(table)}`;
    const list = cols.map(qi).join(", ");
    const rows = (await src.query(`select to_jsonb(t)::text as j from (select ${list} from ${full}) t`)).rows;
    for (let i = 0; i < rows.length; i += 500) {
      const batch = "[" + rows.slice(i, i + 500).map((r) => r.j).join(",") + "]";
      await dst.query(`insert into ${full} (${list}) ${overriding} select ${list} from jsonb_populate_recordset(null::${full}, $1::jsonb)`, [batch]);
    }
    report.push([`${schema}.${table}`, rows.length]);
  }

  // 4. Sequences of the copied tables continue after the highest copied value
  const seqs = (await dst.query(`
    select n.nspname as schema, c.relname as tbl, a.attname as col, pg_get_serial_sequence(format('%I.%I', n.nspname, c.relname), a.attname) as seq
      from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0
     where n.nspname = 'public' and c.relkind = 'r' and pg_get_serial_sequence(format('%I.%I', n.nspname, c.relname), a.attname) is not null`)).rows;
  for (const s of seqs) {
    await dst.query(`select setval($1, coalesce((select max(${qi(s.col)}) from ${qi(s.schema)}.${qi(s.tbl)}), 0) + 1, false)`, [s.seq]);
  }
  await dst.query("commit");
  for (const [t, n] of report) log(`${t.padEnd(40)} ${n}`);

  // 5. Files of the buckets that exist here (created by the migrations, e.g. "media")
  const buckets = (await dst.query("select id from storage.buckets")).rows.map((r) => r.id);
  const objects = (await src.query(
    "select bucket_id, name, metadata->>'mimetype' as type from storage.objects where bucket_id = any($1) order by bucket_id, name", [buckets])).rows;
  const skippedBuckets = (await src.query("select distinct bucket_id from storage.objects where not (bucket_id = any($1))", [buckets])).rows;
  if (skippedBuckets.length) log(`WARNING: files of buckets missing here are skipped: ${skippedBuckets.map((r) => r.bucket_id).join(", ")}`);
  const enc = (name) => name.split("/").map(encodeURIComponent).join("/");
  let copied = 0;
  const failed = [];
  for (const o of objects) {
    const path = `${o.bucket_id}/${enc(o.name)}`;
    try {
      const r = await fetch(`${SRC_API}/storage/v1/object/${path}`, { headers: headers(SRC_KEY) });
      if (!r.ok) throw new Error(`download ${r.status} ${await r.text()}`);
      const body = Buffer.from(await r.arrayBuffer());
      const u = await fetch(`${DST_API}/storage/v1/object/${path}`, {
        method: "POST",
        headers: { ...headers(DST_KEY), "Content-Type": o.type || r.headers.get("content-type") || "application/octet-stream", "x-upsert": "true" },
        body,
      });
      if (!u.ok) throw new Error(`upload ${u.status} ${await u.text()}`);
      copied++;
      if (copied % 50 === 0) log(`files: ${copied}/${objects.length}`);
    } catch (e) {
      failed.push(`${o.bucket_id}/${o.name}: ${e.message}`);
    }
  }
  log(`files copied: ${copied}/${objects.length}`);
  if (failed.length) {
    for (const f of failed) log(`FAILED ${f}`);
    throw new Error(`${failed.length} files were not copied (data tables are copied; run the command again to retry)`);
  }

  // 6. Check: row counts on both sides
  let diff = 0;
  for (const [schema, table] of plan) {
    const n = async (c) => Number((await c.query(`select count(*) from ${qi(schema)}.${qi(table)}`)).rows[0].count);
    const [a, b] = [await n(src), await n(dst)];
    if (a !== b) { diff++; log(`MISMATCH ${schema}.${table}: cloud ${a}, here ${b}`); }
  }
  if (diff) throw new Error(`${diff} tables differ`);
  log("OK – all tables and files copied");
} catch (e) {
  await dst.query("rollback").catch(() => {});
  console.error("[copy] ERROR:", e.message);
  process.exitCode = 1;
} finally {
  await src.end();
  await dst.end();
}

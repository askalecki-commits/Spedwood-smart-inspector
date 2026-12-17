#!/usr/bin/env node
/**
 * Build-time database deployment (used by `npm run vercel-build`).
 *
 * - Applies supabase/migrations/*.sql that are not yet recorded in supabase_migrations.schema_migrations
 *   (same history table as the Supabase CLI, so `supabase db push` stays compatible).
 * - If DEMO_PASSWORD is set: loads the DEMO organization (supabase/seed.sql, once) and creates/updates the
 *   demo accounts with that password.
 * - Does nothing when no database URL is configured (local builds, CI) and on Vercel preview deployments.
 *
 * Env (provided by the Vercel ↔ Supabase integration): POSTGRES_URL_NON_POOLING or POSTGRES_URL,
 * NEXT_PUBLIC_SUPABASE_URL / SUPABASE_URL, SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY. Optional: DEMO_PASSWORD.
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { createDemoUsers } from "../../../scripts/create-demo-users.mjs";

const root = path.resolve(import.meta.dirname, "../../..");
const dbUrl = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || process.env.DATABASE_URL;
const DEMO_ORG = "5e0d0000-0000-4000-8000-000000000001";

if (!dbUrl) {
  console.log("[deploy-db] no database URL configured – skipping database deployment");
  process.exit(0);
}
// Preview deployments (pull requests) share the production database in the demo setup: never migrate it from an
// unmerged branch. Set DEPLOY_DB_ON_PREVIEW=1 only when previews have their own database.
if (process.env.VERCEL_ENV === "preview" && process.env.DEPLOY_DB_ON_PREVIEW !== "1") {
  console.log("[deploy-db] preview deployment – skipping database deployment (set DEPLOY_DB_ON_PREVIEW=1 to enable)");
  process.exit(0);
}

const u = new URL(dbUrl);
// sslmode=disable: plain connection inside a private network (self-hosted stack, docker network "db" host)
const noSsl = u.searchParams.get("sslmode") === "disable";
for (const k of ["sslmode", "supa", "pgbouncer"]) u.searchParams.delete(k);
const local = noSsl || ["localhost", "127.0.0.1"].includes(u.hostname);
// Supabase serves its own CA chain; the connection is encrypted, certificate pinning is not configured here.
const client = new pg.Client({ connectionString: u.toString(), ssl: local ? false : { rejectUnauthorized: false } });

await client.connect();
try {
  await client.query("select pg_advisory_lock(727274)"); // one deployment at a time
  await client.query(`create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)`);
  const done = new Set((await client.query("select version from supabase_migrations.schema_migrations")).rows.map((r) => r.version));
  const dir = path.join(root, "supabase/migrations");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    const [version, ...rest] = f.replace(/\.sql$/, "").split("_");
    if (done.has(version)) continue;
    const sql = fs.readFileSync(path.join(dir, f), "utf8");
    console.log(`[deploy-db] applying ${f}`);
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into supabase_migrations.schema_migrations(version, name, statements) values ($1, $2, $3)", [version, rest.join("_"), [sql]]);
      await client.query("commit");
    } catch (e) {
      await client.query("rollback");
      throw new Error(`migration ${f} failed: ${e.message}`);
    }
  }
  console.log(`[deploy-db] migrations up to date (${files.length})`);

  if (process.env.DEMO_PASSWORD) {
    const exists = (await client.query("select 1 from public.organizations where id = $1", [DEMO_ORG])).rowCount > 0;
    if (!exists) {
      console.log("[deploy-db] loading DEMO data");
      await client.query("begin");
      try {
        await client.query(fs.readFileSync(path.join(root, "supabase/seed.sql"), "utf8"));
        await client.query("commit");
      } catch (e) {
        await client.query("rollback");
        throw new Error(`demo seed failed: ${e.message}`);
      }
    }
    await createDemoUsers({
      url: process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
      key: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
      password: process.env.DEMO_PASSWORD,
      log: (l) => console.log(`[deploy-db] demo account ${l}`),
    });
    // walks for the next 48 h right away (pg_cron keeps generating them afterwards)
    await client.query("select app.generate_walks(now(), now() + interval '48 hours')");
  }
} finally {
  await client.query("select pg_advisory_unlock(727274)").catch(() => {});
  await client.end();
}

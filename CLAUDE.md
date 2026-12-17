# CLAUDE.md – working notes for AI agents

Monorepo: `supabase/` (Postgres schema, RLS, RPC, pgTAP tests, demo seed), `apps/web` (Next.js 16 admin panel),
`apps/mobile` (Flutter field app), `scripts/` (demo users, local E2E), `docs/`.

## Rules from the product owner
- No secrets in code. Config via env (`.env.local`, `--dart-define`). Never commit `.env*` (except `.env.example`).
- No fake features, dead buttons or simulated integrations. Do not present untested code as working; record
  what was verified in PROJECT_STATUS.md.
- QR payload = `${APP_URL}/q/<token>` only. AI must never approve safety procedures (four-eyes enforced in DB).
- No continuous location tracking. No ISO compliance claims.
- User-facing text: Polish source + EN/UK/DE (web: `src/lib/i18n/*.ts`, typed by `Dict`; mobile: `lib/l10n/*.arb`).

## Architecture invariants
- Every table has `org_id` + RLS. Permission checks: `app.has_perm(org, perm)`; matrix in `role_permissions`.
- Walk results are written ONLY through `public.sync_walk(p jsonb)` (idempotent by `client_uuid`). Server validation
  reason codes are mirrored in `apps/mobile/lib/domain/rules.dart` – keep them in sync.
- Storage bucket `media` is private; object paths start with `<org_id>/`.
- Next.js: read `apps/web/node_modules/next/dist/docs/` before using framework APIs (v16: `proxy.ts`, async params).
  Flutter: use `package:material_ui` (the `flutter/material.dart` import is deprecated in this SDK).

- Web field view `(field)/inspect` mirrors walk validation in `apps/web/src/lib/field-rules.ts` – third copy of the
  reason codes (server, mobile `rules.dart`, web). Offline queue: `src/lib/field-queue.ts` (IndexedDB).
- Field photo markup: pure drawing in `src/lib/annotate.ts` (unit-tested with a recording ctx), UI in
  `components/field/photo-annotator.tsx` (marks burned into the JPEG). Field instruction views: `(field)/inspect/instructions`,
  `/inspect/scan`; `/q/<token>` sends field users (walks.execute without instructions.edit/control_points.manage) there.
- Tailwind v4 + Turbopack needs `turbopack.rules['*.css']` in `next.config.ts`; without it the build ships unstyled CSS
  and E2E still passes – check a screenshot after touching build config.
- `apps/web/vercel.json` pins functions to `fra1` (same region as the Supabase DB in Frankfurt); Vercel's default iad1
  made every page several transatlantic DB round trips (seconds per click).
- Env names: ANON||PUBLISHABLE and SERVICE_ROLE||SECRET (see `src/lib/env.ts`) so the Vercel↔Supabase integration works.

- Real data: `create_organization` (super_admin anywhere) makes a non-demo org; `install_hse_fire_pack` content lives in
  `app.hse_fire_pack()` (SQL jsonb in migration 20261217000001) – Polish texts quote the exact field-UI button labels
  (`t.field.*`, `t.walk.results.*`): keep them in sync. Pack instructions are ai_generated, in_review, no human author.
  Quick add: `quick_add_control_points` uses `checklist_templates.code_prefix/default_instruction_id/default_point_seconds`.
- Accounts: no Supabase e-mails (invite/magic link needed Supabase Site URL config and broke on prod). Service-role helpers in
  `src/lib/accounts.ts` (confirmed accounts; never-used password-less accounts get a password), short logins →
  `<login>@login.spedwood.local` (`src/lib/login.ts`, login form uses `toAuthEmail`).
- AI: `src/lib/ai-core.ts` is pure (takes a model) and tested with `MockLanguageModelV4` from `ai/test`; server glue in
  `src/lib/ai.ts` + `app/(app)/ai-actions.ts`. Model = `AI_GATEWAY_MODEL` (no hardcoded IDs); AI UI hidden when unset.
  `ai_generated` is sticky (trigger) and forces four-eyes approval.
- Reports: data from RPC `report_summary`; exports in `app/api/reports/export/route.ts`. Excel sheet names must pass
  `safe()` (no `*?:\/[]`, ≤31 chars) or exceljs throws.

- Self-hosting: `deploy/selfhost/` (compose: supabase/postgres + gotrue + postgrest + realtime + storage-api, Caddy
  replaces Kong/Envoy and routes `/auth|rest|storage|realtime/v1`; internal `:8000` for the web container).
  `spedwood.sh` keeps state in `SPEDWOOD_HOME` (/srv/spedwood). Web server uses `SUPABASE_INTERNAL_URL` +
  `serverCookieOptions()` (cookie name from the public URL) – keep both in proxy.ts, supabase/server.ts, admin.ts.
  DB init SQL needs webhooks.sql (roles.sql references supabase_functions_admin). Guide: docs/SELF_HOSTING.md.
  Container testing: docker build needs the proxy CA injected (temporary Dockerfile copy), then `SPEDWOOD_SKIP_BUILD=1`.

## Commands
- DB: `npx supabase start -x studio,imgproxy,vector,logflare,edge-runtime,supavisor,mailpit`; `npx supabase test db`;
  after schema change regenerate types: `npx supabase gen types typescript --local > apps/web/src/lib/database.types.ts`.
- Web: `npm run typecheck && npm run lint && npm test && npm run build` (in apps/web).
- Mobile: `flutter analyze && flutter test` (in apps/mobile); live sync test: `SSI_LIVE=1 ... flutter test test/live`.
- Vercel build: `npm run vercel-build` = `scripts/deploy-db.mjs` (migrations + demo data if DEMO_PASSWORD) + `next build`. Skipped on
  `VERCEL_ENV=preview` (PR previews share the prod DB) unless `DEPLOY_DB_ON_PREVIEW=1`.
- E2E: `node scripts/e2e-local.mjs` (needs running stack, demo users, web on :3000).
- In this cloud container: start dockerd manually; set `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.

## After each stage
Update PROJECT_STATUS.md, README.md, ROADMAP.md, CHANGELOG.md and this file; run all tests.

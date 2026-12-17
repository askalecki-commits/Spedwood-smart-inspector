# One-off jobs of the self-hosted installation (build context: repository root).
#   node apps/web/scripts/deploy-db.mjs   database migrations (+ DEMO data when DEMO_PASSWORD is set)
#   node tools/copy-from-cloud.mjs        copy data and photos from Supabase Cloud
FROM node:22-alpine
WORKDIR /app
RUN npm init -y >/dev/null && npm install --omit=dev --no-audit --no-fund pg@8
COPY supabase/migrations supabase/migrations
COPY supabase/seed.sql supabase/seed.sql
COPY scripts/create-demo-users.mjs scripts/create-demo-users.mjs
COPY apps/web/scripts/deploy-db.mjs apps/web/scripts/deploy-db.mjs
COPY deploy/selfhost/tools/*.mjs tools/
USER node
CMD ["node", "apps/web/scripts/deploy-db.mjs"]

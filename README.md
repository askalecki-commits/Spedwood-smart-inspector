# SPEDWOOD Smart Inspector

System do instrukcji stanowiskowych, obchodów (Gemba / cyfrowe obchody), punktów kontrolnych z kodami QR,
checklist, niezgodności i działań korygujących (CAPA) dla zakładu przetwórstwa drewna. Architektura SaaS
z izolacją firm (multi-tenant).

| Część | Technologia | Katalog |
|---|---|---|
| Baza danych, logowanie, pliki, realtime | Supabase (PostgreSQL 17, RLS, pg_cron) | `supabase/` |
| Panel kierownika / administratora (web) | Next.js 16, TypeScript, Tailwind | `apps/web/` |
| Aplikacja mobilna pracownika (iOS / Android / tablety) | Flutter, SQLite (SQLCipher) | `apps/mobile/` |

Pracownik może też wykonywać obchody w przeglądarce telefonu (np. Safari na iPhonie) pod adresem `/inspect` –
bez instalowania aplikacji. Wdrożenie jednym kliknięciem: [docs/INSTALL.md](docs/INSTALL.md#0-najprościej-vercel--supabase-link-do-otwarcia-na-telefonie).

Raporty PDF / Excel / CSV są w menu **Raporty**. Asystent AI (szkice instrukcji, tłumaczenia, propozycje checklist –
zawsze zatwierdza człowiek) włącza się zmienną `AI_GATEWAY_MODEL` – patrz [docs/INSTALL.md](docs/INSTALL.md#ai).

Status etapu i to, co zostało (a co nie zostało) przetestowane: **[PROJECT_STATUS.md](PROJECT_STATUS.md)**.

## Szybki start (lokalnie)

Wymagane: Docker, Node.js 22, (dla aplikacji mobilnej) Flutter 3.50+.

```bash
npm ci                                   # Supabase CLI
npx supabase start                       # baza + migracje + dane DEMO (supabase/seed.sql)
npx supabase test db                     # 97 testów pgTAP (RLS, synchronizacja, anty-fraud, harmonogramy, AI, pakiet BHP/ppoż)

# konta demo – hasło podajesz sam, nie jest zapisane w repozytorium
npx supabase status -o env               # skopiuj ANON_KEY i SERVICE_ROLE_KEY
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY=... DEMO_PASSWORD='min-12-znakow' \
  node scripts/create-demo-users.mjs

# panel web
cd apps/web && cp .env.example .env.local   # uzupełnij NEXT_PUBLIC_SUPABASE_ANON_KEY
npm ci && npm run dev                       # http://localhost:3000, login np. production.manager@demo.spedwood.local

# test end-to-end (API + wszystkie ekrany panelu)
SUPABASE_ANON_KEY=... DEMO_PASSWORD=... node scripts/e2e-local.mjs

# aplikacja mobilna
cd apps/mobile && flutter test
flutter run --dart-define=SUPABASE_URL=http://<IP-komputera>:54321 --dart-define=SUPABASE_ANON_KEY=...
```

## Dokumentacja

- [Architektura](docs/ARCHITECTURE.md) · [Baza danych](docs/DATABASE.md) · [Bezpieczeństwo i anty-fraud](docs/SECURITY.md)
- [Instalacja i wdrożenie](docs/INSTALL.md) · [Własny serwer firmy (Windows Server + Hyper-V)](docs/SELF_HOSTING.md) · [Budowanie aplikacji iOS/Android, TestFlight, ABM, Google Play](docs/MOBILE_BUILD.md)
- [Instrukcja administratora](docs/ADMIN_GUIDE.md) · [Instrukcja pracownika](docs/WORKER_GUIDE.md)
- [Koszty utrzymania](docs/COSTS.md) · [Plan rozwoju](ROADMAP.md) · [Zmiany](CHANGELOG.md)

## Zasady

- Żadnych kluczy ani haseł w kodzie. Konfiguracja wyłącznie przez zmienne środowiskowe / `--dart-define`.
- Kod QR zawiera tylko adres `https://<aplikacja>/q/<losowy-token>` – bez danych firmy i bez uprawnień.
- Dane DEMO są oznaczone (`is_demo`, „[DEMO]”) i wymagają dostosowania do warunków zakładu.
- System wspiera procesy ISO 9001/14001/45001, ale **nie deklaruje zgodności ani certyfikacji**.

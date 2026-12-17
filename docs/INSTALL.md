# Instalacja i wdrożenie

## 0. Najprościej: Vercel + Supabase (link do otwarcia na telefonie)

1. vercel.com → konto Hobby (logowanie przez GitHub) → **Add New → Project** → importuj to repozytorium.
2. **Root Directory**: `apps/web`. Zmienna środowiskowa `DEMO_PASSWORD` (min. 12 znaków) – hasło kont demo.
   Bez niej baza dostaje tylko schemat, bez danych demo.
3. W projekcie Vercel: **Storage → Create Database → Supabase** (region Frankfurt, plan Free) → podłącz do projektu.
   Panel działa w regionie `fra1` (plik `apps/web/vercel.json`) – baza musi być w tym samym regionie (Frankfurt), inaczej strony będą wolne.
   Integracja sama ustawia `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
   `POSTGRES_URL_NON_POOLING` itd. – nic nie wklejasz ręcznie.
4. **Redeploy**. Skrypt `vercel-build` (`scripts/deploy-db.mjs`) wdraża migracje, dane demo i konta
   `<rola>@demo.spedwood.local`, potem buduje panel. Adres kodów QR = `NEXT_PUBLIC_APP_URL` albo domena produkcyjna Vercel.
5. Na iPhonie: otwórz `https://<projekt>.vercel.app`, zaloguj się `worker@demo.spedwood.local` i hasłem `DEMO_PASSWORD`.
   Safari zapyta o dostęp do aparatu przy pierwszym skanie.

Dla produkcji: nie ustawiaj `DEMO_PASSWORD` (lub usuń konta demo) i przejdź na płatne plany zgodnie z [COSTS.md](COSTS.md).

<a id="ai"></a>
### Asystent AI (opcjonalnie)
Zapytania idą przez Vercel AI Gateway. Ustaw w projekcie Vercel (Settings → Environment Variables):
- `AI_GATEWAY_MODEL` – identyfikator modelu w postaci `dostawca/model`, wybrany z listy
  https://vercel.com/ai-gateway/models (model obsługujący obrazy, jeśli chcesz szkice ze zdjęć);
- opcjonalnie `AI_DAILY_LIMIT` – maks. zapytań AI na firmę na dobę (domyślnie 100).

Na Vercelu uwierzytelnienie działa automatycznie (OIDC). Poza Vercelem ustaw `AI_GATEWAY_API_KEY` (klucz z
zakładki AI Gateway). Zapytania zużywają kredyty AI Gateway na koncie zespołu – właściciel konta musi je
włączyć/opłacić w panelu Vercel. Po zmianie zmiennych: **Redeploy**. Bez `AI_GATEWAY_MODEL` funkcje AI są ukryte.

## 1. Środowisko lokalne (programista)
Patrz [README](../README.md#szybki-start-lokalnie). Supabase CLI uruchamia całą bazę w Dockerze,
stosuje migracje i dane DEMO.

## 2. Produkcja – zalecany wariant: Supabase Cloud + panel w kontenerze

### 2.1 Supabase
1. Utwórz projekt w Supabase (region UE, np. Frankfurt – dane w UE).
2. Zastosuj migracje z komputera administratora:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push            # tylko migracje, BEZ danych DEMO
   ```
3. W panelu Supabase: **Database → Extensions** – sprawdź, że `pg_cron` jest włączone (migracja je tworzy, jeśli to możliwe).
4. **Authentication → URL Configuration**: Site URL = adres panelu, Redirect URLs = `https://<panel>/auth/callback`.
5. **Authentication → SMTP**: własny serwer SMTP (wymagany do wysyłki zaproszeń i linków logowania w produkcji).
6. Utwórz pierwszą firmę i pierwszego administratora (SQL Editor, jednorazowo):
   ```sql
   insert into public.organizations(name, slug) values ('SPEDWOOD Sp. z o.o.', 'spedwood') returning id;
   -- załóż użytkownika w Authentication → Users (Invite), potem:
   insert into public.memberships(org_id, user_id, role) values ('<org id>', '<user id>', 'super_admin');
   ```
   Kolejnych pracowników zaprasza już administrator z panelu (Użytkownicy → Zaproś).
7. Opcjonalnie dane DEMO na osobnym projekcie testowym: `psql "<connection string>" -f supabase/seed.sql`.

### 2.2 Panel web (Docker)
```bash
cp .env.example .env            # uzupełnij adres i klucz publiczny Supabase oraz adres panelu
docker compose up -d --build    # panel na porcie 3000
```
Przed kontenerem ustaw reverse proxy z HTTPS (np. Caddy, Nginx, Traefik). `NEXT_PUBLIC_APP_URL` musi być
docelowym adresem HTTPS – trafia do kodów QR, więc **nie zmieniaj go po wydrukowaniu etykiet**
(albo zachowaj przekierowanie ze starego adresu `/q/*`).

Alternatywa: hosting Node.js / Vercel – `apps/web` to standardowa aplikacja Next.js (`npm run build`, `npm start`).

### 2.3 Aplikacja mobilna
Patrz [MOBILE_BUILD.md](MOBILE_BUILD.md).

## 3. Wariant w pełni lokalny (serwer w zakładzie)
Gotowy pakiet: `deploy/selfhost/` (panel + własny Supabase + HTTPS w Dockerze, skrypt `spedwood.sh`: instalacja,
kopie zapasowe, odtwarzanie, aktualizacja, przeniesienie danych z Supabase Cloud). Instrukcja krok po kroku dla
informatyka, od maszyny wirtualnej Hyper-V na Windows Server: [SELF_HOSTING.md](SELF_HOSTING.md).

## 4. Kopie zapasowe i aktualizacje
- Supabase Pro: codzienne kopie (7 dni); dla dłuższej historii – PITR lub własny pg_dump.
- Aktualizacja: `git pull`, `npx supabase db push`, `docker compose up -d --build`. Migracje są wyłącznie przyrostowe.

## 5. CI/CD
`.github/workflows/ci.yml` przy każdym PR: typy, lint, testy i build panelu; analiza i testy aplikacji;
testy pgTAP, test end-to-end i test synchronizacji mobilnej na lokalnym Supabase. Wdrożenie produkcyjne
(push obrazu do rejestru, `db push`) dodaj po wyborze hostingu – wymaga sekretów w ustawieniach repozytorium.

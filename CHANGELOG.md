# Changelog

## [0.2.0] – 2026-12-15 – Obchody w przeglądarce telefonu (iPhone / Safari)

### Dodano
- Widok pracownika w panelu web (`/inspect`): lista obchodów, skan QR aparatem w przeglądarce (jsQR),
  wszystkie typy odpowiedzi, zdjęcia z aparatu, podpis palcem, wymagany komentarz i zdjęcie przy NOK,
  kolejka offline (IndexedDB) i wysyłka przez `sync_walk`, zakończenie obchodu. Manifest PWA (ikona na ekranie głównym).
- `apps/web/scripts/deploy-db.mjs`: przy buildzie na Vercelu wdraża migracje i (jeśli ustawiono `DEMO_PASSWORD`)
  dane i konta demo. Obsługa zmiennych z integracji Vercel ↔ Supabase (`*_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`).

### Naprawiono
- Panel nie miał stylów (brak reguły Tailwind dla Turbopack) – od etapu 1. Teraz style są w buildzie.
- `create-demo-users.mjs` aktualizuje hasło istniejących kont demo i obsługuje nowe klucze `sb_secret_…`.

## [0.1.0] – 2026-12-14 – Etap 1 (MVP)

### Dodano
- Schemat bazy multi-tenant (30 tabel) z RLS dla 11 ról i 16 uprawnień, dziennik audytowy na 22 tabelach.
- Kody QR z trwałymi identyfikatorami: generowanie, unieważnianie i wymiana, wydruk arkuszy etykiet A4 (PDF), PNG/SVG.
- Punkty kontrolne, checklisty (13 typów odpowiedzi, pytania warunkowe, punktacja, pula pytań losowych).
- Trasy obchodów, typy obchodów definiowane przez administratora, harmonogramy (co godzinę, dziennie, na zmianę,
  tygodniowo, miesięcznie, dni robocze, przed/po produkcji, ad hoc), automatyczne generowanie obchodów (pg_cron).
- Synchronizacja offline `sync_walk` (idempotentna), wykrywanie nieprawidłowości (zbyt krótki obchód, zbyt szybkie
  przejścia, nietypowa kolejność, unieważniony kod, przesunięcie zegara, wykonanie poza oknem).
- Niezgodności z automatycznym tworzeniem z wyników NOK, 5 x Dlaczego, eskalacja, powtarzalność.
- Instrukcje z rewizjami, zasadą dwóch osób dla procedur bezpieczeństwa, eksport PDF A4/A3 z logo i QR, potwierdzenia zapoznania.
- Panel web: pulpit kierownika (realtime), wszystkie ekrany MVP, zaproszenia (e-mail / link / kod jednorazowy).
- Aplikacja Flutter: offline, szyfrowana baza SQLCipher, skan QR tylko aparatem, zdjęcia tylko z aparatu, kolejka wysyłki.
- Dane DEMO: 12 działów, 14 maszyn, 36 punktów, 12 checklist, 10 tras, 10 instrukcji, 9 harmonogramów.
- Testy: 59 pgTAP, 9 vitest, 23 testy Flutter, test end-to-end i test synchronizacji mobilnej na żywym serwerze; CI GitHub Actions.

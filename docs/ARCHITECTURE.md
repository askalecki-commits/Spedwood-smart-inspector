# Architektura

```
 Telefon / tablet (Flutter)            Przeglądarka (panel Next.js)
 ┌──────────────────────────┐          ┌───────────────────────────┐
 │ SQLite (SQLCipher)       │          │ Server Components + akcje │
 │  - pakiet obchodów       │          │ serwerowe (zod), proxy.ts │
 │  - kolejka wyników       │          │ PDF (pdf-lib), QR         │
 └────────────┬─────────────┘          └─────────────┬─────────────┘
              │ HTTPS (JWT użytkownika)               │ HTTPS (cookie sesji)
              ▼                                       ▼
 ┌───────────────────────────────────────────────────────────────────┐
 │ Supabase: Auth · PostgREST · Storage (prywatny bucket media) ·    │
 │ Realtime · PostgreSQL 17 (RLS, funkcje RPC, pg_cron)              │
 └───────────────────────────────────────────────────────────────────┘
```

## Zasady
- **Jedna baza, wiele firm.** Każda tabela ma `org_id`; Row Level Security wpuszcza tylko członków firmy
  z odpowiednim uprawnieniem (`app.has_perm`). Panel i aplikacja używają klucza publicznego (anon) i JWT
  użytkownika – serwer nigdy nie ufa klientowi. Klucz `service_role` jest używany wyłącznie opcjonalnie
  do wysyłki e-maili z zaproszeniami.
- **Logika biznesowa w bazie** (funkcje `SECURITY DEFINER`): synchronizacja obchodów, generowanie z harmonogramów,
  wykrywanie nadużyć, tworzenie niezgodności, eskalacje, workflow instrukcji, zaproszenia. Dzięki temu web,
  mobile i przyszłe integracje mają identyczne reguły.
- **Offline-first na telefonie.** Aplikacja pobiera „pakiet” (`my_walk_bundle`: obchody na 24 h, punkty, checklisty,
  tokeny QR). Wyniki zapisuje lokalnie z UUID klienta i wysyła, gdy jest sieć (`sync_walk`). Ponowne wysłanie
  tego samego UUID nie tworzy duplikatu. Czas wykonania (z telefonu) jest przechowywany osobno od czasu odbioru
  przez serwer (`received_at`), a różnica zegara jest oznaczana.
- **Konflikty.** Punkt w obchodzie można zapisać raz; drugi zapis (np. z innego urządzenia) jest odrzucany
  z kodem `point_already_recorded` i zapisywany w dzienniku audytowym.
- **Pliki** w prywatnym buckecie `media` pod ścieżką `<org_id>/...`; dostęp przez krótkotrwałe podpisane adresy.
- **Realtime**: pulpit kierownika odświeża się po zmianach obchodów, wyników i niezgodności (z zapasowym odpytywaniem co 60 s).

## Moduły kodu
- `supabase/migrations/…01` firmy, profile, członkostwa, macierz uprawnień · `…02` struktura, maszyny, zespoły,
  zmiany, zaproszenia, instrukcje · `…03` checklisty, punkty, QR · `…04` typy/trasy/harmonogramy/obchody/wyniki/
  niezgodności/powiadomienia/urządzenia · `…05` audyt, logika, RPC · `…06` storage, cron, realtime.
- `apps/web/src/app/(app)/*` ekrany panelu, `src/app/api/*` PDF i QR, `src/lib/*` autoryzacja, i18n, QR, PDF.
- `apps/mobile/lib/domain` modele i reguły (czysty Dart), `lib/data` baza lokalna i synchronizacja, `lib/ui` ekrany.

## Dlaczego te wybory
- Supabase zamiast własnego backendu: Postgres z RLS daje izolację firm wymuszoną w jednym miejscu, a Auth,
  Storage i Realtime są gotowe. Można hostować w chmurze Supabase lub samodzielnie (Docker).
- Next.js (bez Cache Components): każdy ekran zależy od zalogowanego użytkownika i RLS, więc strony są dynamiczne.
- Flutter: jedna baza kodu iOS/Android/tablety, dobra obsługa aparatu i SQLite.

## Przyszłe integracje
Punkty rozszerzeń: RPC w schemacie `public` (dla ERP/CMMS), tabela `notifications` (kolejka push/e-mail),
`audit_log` (eksport do SIEM), webhooki Supabase (Database Webhooks) na `issues` i `walks`.

# Baza danych

PostgreSQL 17 (Supabase). Migracje w `supabase/migrations`, testy w `supabase/tests` (pgTAP), dane DEMO w `supabase/seed.sql`.

## Tabele (schemat `public`)
| Grupa | Tabele |
|---|---|
| Firmy i dostęp | organizations, org_settings, profiles, memberships, role_permissions, invitations, org_counters |
| Struktura | departments, locations, assets, teams, team_members, shifts |
| Instrukcje | instructions, instruction_revisions, instruction_acknowledgements |
| Kontrola | checklist_templates, checklist_items, control_points, qr_codes |
| Obchody | walk_types, walk_templates, walk_template_points, walk_schedules, walks, walk_point_results |
| Działania | issues, notifications, devices, audit_log |
| AI | ai_requests (dziennik zapytań AI, tylko dopisywanie) |

## Najważniejsze funkcje RPC
| Funkcja | Kto | Co robi |
|---|---|---|
| `my_walk_bundle(org, hours)` | pracownik | pakiet offline: obchody, punkty, checklisty, tokeny QR |
| `sync_walk(p jsonb)` | pracownik | zapis wyników (idempotentnie), walidacja, zamknięcie obchodu, flagi nadużyć |
| `generate_walks_now(org, hours)` | kierownik | natychmiastowe wygenerowanie obchodów z harmonogramów |
| `create_adhoc_walk(...)` | kierownik | obchód ad hoc |
| `resolve_qr(token)` | członek firmy | co oznacza kod (nic dla osób spoza firmy) |
| `replace_qr_code`, `ensure_qr_code`, `mark_qr_printed` | uprawnienie qr.manage | cykl życia kodów |
| `submit/approve/reject_instruction_revision`, `create_instruction_revision` | edytor / zatwierdzający | workflow instrukcji |
| `create_invitation`, `accept_invitation` | admin / zapraszany | zaproszenia (token i kod przechowywane jako skrót SHA-256) |
| `dashboard_summary(org, from, to)` | kierownik | wskaźniki pulpitu |
| `device_heartbeat(...)` | aplikacja | ostatnia synchronizacja urządzenia |
| `report_summary(org, from, to, dept)` | uprawnienie reports.view | dane raportu: wskaźniki, Pareto, trend tygodniowy, listy (do 2000 wierszy, okres ≤ 400 dni) |

## Zadania cykliczne (pg_cron)
- co 10 min: generowanie obchodów z harmonogramów (48 h naprzód),
- co 5 min: statusy obchodów (zbliżający się, przeterminowany, pominięty) i powiadomienia,
- co 15 min: eskalacja przeterminowanych niezgodności.

## Kody odrzucenia w `sync_walk`
`client_uuid_conflict`, `point_not_in_walk`, `invalid_photo_path`, `skip_reason_required`, `scan_required`,
`qr_mismatch`, `qr_revoked`, `timestamps_required`, `invalid_timestamps`, `na_reason_required`, `comment_required`,
`photo_required`, `required_answers_missing`, `ok_with_failed_answers`, `point_already_recorded`, `invalid_format`.
Aplikacja mobilna sprawdza te same reguły przed zapisem (`apps/mobile/lib/domain/rules.dart`).

## Zmiana schematu
Nowa migracja: `npx supabase migration new <nazwa>`, potem `npx supabase db reset`, `npx supabase test db`
i regeneracja typów: `npx supabase gen types typescript --local > apps/web/src/lib/database.types.ts`.

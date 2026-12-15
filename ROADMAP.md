# Plan rozwoju

## Etap 1 – MVP ✅ (2026-12-14)
Logowanie, użytkownicy i zaproszenia, role i uprawnienia (RLS), struktura zakładu, maszyny, instrukcje z rewizjami
i zatwierdzaniem, punkty kontrolne, kody QR, checklisty, trasy i harmonogramy obchodów, wykonywanie obchodów offline,
niezgodności (CAPA, 5 x Dlaczego), pulpit kierownika, dziennik audytowy, dane DEMO.

## Etap 1.1 – obchody w przeglądarce telefonu ✅ (2026-12-15)
Widok `/inspect` dla Safari/Chrome (skan QR aparatem, zdjęcia, kolejka offline), wdrożenie Vercel + Supabase
jednym kliknięciem z automatyczną migracją bazy. Do zrobienia: sprawdzenie na fizycznym iPhonie.

## Etap 2 – powiadomienia, edytor zdjęć, instrukcje w aplikacji
- Push FCM (Android) i APNs przez FCM (iOS): funkcja Edge rozsyłająca `notifications` z `push_status = 'pending'`.
- Edytor zdjęć: strzałki, obszary, tekst, numeracja, kadrowanie, oznaczenie zagrożeń, porównanie OK/NOK.
- Podgląd instrukcji w aplikacji mobilnej po zeskanowaniu kodu instrukcji/maszyny, potwierdzenie zapoznania na telefonie.
- Tworzenie punktu kontrolnego z telefonu (zdjęcie miejsca, lokalizacja, automatyczny QR).
- Wideo w instrukcjach (nagrywanie w aplikacji).

## Etap 3 – raporty i analityka
- Raporty PDF / Excel / CSV, Pareto niezgodności, trendy, wysyłka raportów e-mailem według harmonogramu.
- Mapa zakładu z punktami i statusami.
- Uniwersalny kreator formularzy audytów (rozszerzenie checklist o sekcje, wagi sekcji, szablony audytów).
- Retencja danych (automatyczne usuwanie wg ustawień RODO), eksport danych firmy.
- NFC jako dodatkowe potwierdzenie obecności.

## Etap 4 – AI
- Asystent AI (dostawca konfigurowany przez zmienne środowiskowe): szkic instrukcji ze zdjęć, głosu lub tekstu,
  tłumaczenia, generowanie checklist, import PDF/Word. Każdy szkic AI wymaga zatwierdzenia przez dwie osoby
  (już wymuszone w bazie dla `ai_generated`).

## Etap 5 – integracje i SaaS
- Integracje: ERP, CMMS (zlecenia serwisowe), SSO (Azure AD / Google), webhooki.
- Panel operatora SaaS (zakładanie firm, plany, limity).

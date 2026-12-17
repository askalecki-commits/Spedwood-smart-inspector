# Plan rozwoju

## Etap 1 – MVP ✅ (2026-12-14)
Logowanie, użytkownicy i zaproszenia, role i uprawnienia (RLS), struktura zakładu, maszyny, instrukcje z rewizjami
i zatwierdzaniem, punkty kontrolne, kody QR, checklisty, trasy i harmonogramy obchodów, wykonywanie obchodów offline,
niezgodności (CAPA, 5 x Dlaczego), pulpit kierownika, dziennik audytowy, dane DEMO.

## Etap 1.1 – obchody w przeglądarce telefonu ✅ (2026-12-15)
Widok `/inspect` dla Safari/Chrome (skan QR aparatem, zdjęcia, kolejka offline), wdrożenie Vercel + Supabase
jednym kliknięciem z automatyczną migracją bazy. Do zrobienia: sprawdzenie na fizycznym iPhonie.

## Etap 3/4 (część) – raporty i asystent AI ✅ (2026-12-15)
- Raporty PDF / Excel / CSV, Pareto, trend tygodniowy.
- Asystent AI: szkic instrukcji z notatek i zdjęć, tłumaczenia, propozycje checklist (zatwierdza zawsze człowiek).

## Etap 2 (część) – oznaczanie zdjęć i instrukcje w wersji Safari ✅ (2026-12-15)
- Edytor oznaczeń zdjęć i instrukcje z potwierdzeniem zapoznania w widoku telefonu (`/inspect`).

## Start na prawdziwych danych ✅ (2026-12-17)
- Prawdziwa firma obok demo, pakiet „Obchód BHP i ppoż” (10 typów punktów, instrukcje do zatwierdzenia), szybkie dodawanie punktów.

## Własny serwer firmy ✅ (2026-12-17)
- Pakiet Docker (panel + Supabase + HTTPS), kopie zapasowe, aktualizacje, przeniesienie danych z chmury,
  instrukcja dla Windows Server + Hyper-V. Do zrobienia przez firmę: instalacja na serwerze, przeniesienie danych,
  wydruk kodów QR z nowym adresem, potem wyłączenie wersji w chmurze.

## Etap 2 – powiadomienia, edytor zdjęć, instrukcje w aplikacji
- Push FCM (Android) i APNs przez FCM (iOS): funkcja Edge rozsyłająca `notifications` z `push_status = 'pending'`.
- Edytor zdjęć w aplikacji Flutter (w wersji Safari już jest); dalej: kadrowanie, porównanie OK/NOK.
- Podgląd instrukcji i potwierdzenie zapoznania w aplikacji Flutter (w wersji Safari już jest); instrukcje offline.
- Tworzenie punktu kontrolnego z telefonu (zdjęcie miejsca, lokalizacja, automatyczny QR).
- Wideo w instrukcjach (nagrywanie w aplikacji).

## Etap 3 – raporty i analityka
- Wysyłka raportów e-mailem według harmonogramu (raporty PDF / Excel / CSV są już gotowe).
- Mapa zakładu z punktami i statusami.
- Uniwersalny kreator formularzy audytów (rozszerzenie checklist o sekcje, wagi sekcji, szablony audytów).
- Retencja danych (automatyczne usuwanie wg ustawień RODO), eksport danych firmy.
- NFC jako dodatkowe potwierdzenie obecności.

## Etap 4 – AI
- Asystent AI – dalsza część: szkic z nagrania głosowego, import PDF/Word, podpowiedzi przyczyn przy niezgodnościach. Każdy szkic AI wymaga zatwierdzenia przez dwie osoby
  (już wymuszone w bazie dla `ai_generated`).

## Etap 5 – integracje i SaaS
- Integracje: ERP, CMMS (zlecenia serwisowe), SSO (Azure AD / Google), webhooki.
- Panel operatora SaaS (zakładanie firm, plany, limity).

# Status projektu – 2026-12-17, etap 1 (MVP) + wersja dla iPhone'a + raporty i asystent AI (0.3.0) + oznaczanie zdjęć i instrukcje na telefonie (0.4.0) + prawdziwe dane i pakiet BHP/ppoż (0.5.0) + instalacja na własnym serwerze (0.6.0)

## Co działa i jak to sprawdzono

| Obszar | Stan | Weryfikacja |
|---|---|---|
| Baza: multi-tenant, RLS, 11 ról | gotowe | 17 testów pgTAP (izolacja firm, eskalacja uprawnień, dezaktywacja) |
| Synchronizacja obchodów, anty-fraud | gotowe | 22 testy pgTAP + test E2E + test kodu mobilnego na żywej bazie |
| Harmonogramy, generowanie obchodów, statusy, eskalacje | gotowe | 19 testów pgTAP (w tym zmiana nocna, 31. dzień miesiąca, idempotencja) |
| Instrukcje: rewizje, zasada dwóch osób, PDF A4/A3 | gotowe | pgTAP + E2E (zatwierdzenie przez drugą osobę, wygenerowanie PDF) |
| Kody QR: PNG/SVG, arkusz etykiet PDF, resolver, wymiana | gotowe | E2E (PNG, PDF, przekierowanie `/q/<token>`) |
| Panel web – wszystkie ekrany MVP | gotowe | build produkcyjny, `tsc`, ESLint, 9 testów vitest, E2E otwiera każdy ekran jako kierownik/admin i sprawdza odmowy dla pracownika |
| Obraz Docker panelu | gotowe | zbudowany lokalnie, E2E przechodzi na kontenerze |
| Aplikacja mobilna – logika offline i synchronizacji | gotowe | `flutter analyze` bez uwag, 23 testy jednostkowe, test synchronizacji na żywym serwerze (wysyłka zdjęć, idempotencja, zamknięcie obchodu, utworzenie niezgodności) |
| Aplikacja mobilna – ekrany, aparat, skaner | napisane, **nieuruchomione na urządzeniu** | patrz niżej |
| Obchody w przeglądarce telefonu (`/inspect`, Safari na iPhonie) | gotowe | test Playwright w emulacji iPhone 13 (WebKit-podobny widok, sztuczna kamera): logowanie pracownika, skan QR aparatem, blokada NOK bez komentarza, NOK ze zdjęciem → niezgodność na serwerze, zapis bez sieci i wysyłka po powrocie, zakończenie niepełnego obchodu z flagami anty-fraud. 4 testy vitest reguł walidacji. **Nie sprawdzono na fizycznym iPhonie.** |
| Raporty (`/reports`): wskaźniki, Pareto punktów i działów, trend tygodniowy, listy; eksport PDF / Excel / CSV | gotowe | 7 testów pgTAP funkcji `report_summary` (sumy, uprawnienia, izolacja firm, zły okres), 4 testy vitest (okres w strefie firmy, Pareto, CSV z ochroną przed formułami), test Playwright: strona, PDF (obejrzany), Excel (6 arkuszy), oba CSV, odmowa dla pracownika (strona i eksport) |
| Asystent AI: szkic instrukcji (notatki + do 3 zdjęć), tłumaczenie instrukcji, propozycje pozycji checklisty | gotowe w kodzie, **nie sprawdzone z prawdziwym modelem** | 3 testy vitest na modelu testowym (mapowanie odpowiedzi, tłumaczenie z zachowaniem kroków i zdjęć, porządkowanie checklisty), 7 testów pgTAP (szkic AI nie do zatwierdzenia przez autora nawet poza BHP, znacznika AI nie da się zdjąć, dziennik zapytań AI tylko do odczytu), test Playwright: karty AI widoczne dla edytora, błąd modelu kończy się czytelnym komunikatem. Kontener nie ma dostępu do AI Gateway, więc żadne prawdziwe zapytanie nie zostało wykonane. |
| Telefon (Safari): edytor oznaczeń na zdjęciach (strzałka, ramka, koło, tekst, numer, kolory, cofnij) | gotowe | 3 testy vitest rysowania, test Playwright w emulacji iPhone 13: narysowanie wszystkich znaków, zapis NOK, pobranie wysłanego zdjęcia z serwera i sprawdzenie, że zawiera oznaczenia. **Nie sprawdzono na fizycznym iPhonie** (dotyk palcem). |
| Telefon (Safari): instrukcje – lista, wyszukiwanie, skan kodu maszyny/punktu/instrukcji, potwierdzenie zapoznania | gotowe | test Playwright (iPhone 13): lista, widok instrukcji, potwierdzenie zapisane w bazie, skan kodu QR instrukcji aparatem otwiera właściwą instrukcję; E2E panelu bez zmian |
| Automatyczne wdrożenie bazy przy buildzie Vercel (`scripts/deploy-db.mjs`) | gotowe | uruchomione na pustej bazie: 6 migracji, dane demo, 11 kont; drugie uruchomienie bez zmian; E2E przechodzi na tak wdrożonej bazie |
| Prawdziwa firma obok demo, pakiet „Obchód BHP i ppoż”, szybkie dodawanie punktów (0.5.0) | gotowe | 24 testy pgTAP (tylko superadministrator tworzy firmę, 10 typów + 11 instrukcji w stanie „do zatwierdzenia” bez autora-człowieka, ponowna instalacja nic nie zmienia, numeracja GAS-01…, kody QR, dopisanie do trasy, ponowne użycie miejsca, zatwierdzenie przez człowieka, odmowa dla obcej firmy); test Playwright: utworzenie firmy z ustawień, dodanie 3 punktów, wydruk QR z zaznaczonymi kodami, zatwierdzenie 3 instrukcji, obchód ad hoc, skan kodu GAS-01 sztuczną kamerą w emulacji iPhone 13 → ekran punktu z pytaniami i podpowiedziami → instrukcja punktu. **Treść pakietu nie była weryfikowana przez specjalistę BHP** – to szablon do dostosowania przed zatwierdzeniem. |
| Instalacja na własnym serwerze (0.6.0): `deploy/selfhost` – Docker Compose z Supabase, Caddy HTTPS, `spedwood.sh` | gotowe, **niesprawdzone na Windows Server/Hyper-V i w sieci firmy** | w kontenerze (Docker 29): `install` od zera z certyfikatem `internal`, E2E przez HTTPS (wszystkie kontrole OK), logowanie w emulacji iPhone 13 + zrzut ekranu (style OK), realtime (połączenie websocket i dołączenie do kanału), rejestracja zablokowana (422), cron w bazie; `backup` → usunięcie danych i zdjęć → `restore` (liczby wierszy i zdjęcie wróciły); `copy-from-cloud` z osobnego Supabase CLI (Postgres 17.12, klucz `sb_secret_`) – 33 tabele + zdjęcie, logowanie hasłem z „chmury”, E2E po przeniesieniu OK. Nie uruchomiono: `update` w całości, wariantów `files`/`acme`, Hyper-V, prawdziwego projektu w chmurze. |
| Konta pracowników bez e-maila (0.5.1): zaproszenie z ustawieniem hasła, ręczne dodanie loginem, ustawienie hasła przez administratora | gotowe | 3 testy vitest (loginy z polskimi znakami), test Playwright: dodanie „Jan Kowalski” → login jan.kowalski, zaproszenie dla adresu z martwym kontem bez hasła (jak po starym e-mailu) → ustawienie hasła na emulowanym iPhonie → widok obchodu, logowanie samym loginem, zmiana hasła przez administratora i logowanie nowym, zużyty link odrzucony; E2E i pgTAP bez zmian. **Na produkcji nie sprawdzone** (brak dostępu z kontenera). |

## Czego NIE dało się sprawdzić w tym środowisku

- **Kompilacja iOS i Android.** Brak Xcode (wymaga macOS) i brak Android SDK w kontenerze. Kod przechodzi analizę
  i testy, ale aplikacji nie zbudowano ani nie uruchomiono na telefonie. Procedura: [docs/MOBILE_BUILD.md](docs/MOBILE_BUILD.md).
  Do sprawdzenia na urządzeniu: skaner QR (mobile_scanner), aparat (image_picker), szyfrowana baza (SQLCipher),
  Keychain/Keystore, podpis palcem, działanie bez zasięgu.
- **Powiadomienia push (FCM/APNs).** Nie zaimplementowane w tym etapie. Powiadomienia działają w panelu web
  (lista, licznik, realtime). Kolumny `push_status` i tabela `devices.push_token` są przygotowane – etap 2.
- **E-maile z zaproszeniami** nie są wysyłane (od 0.5.1): link i kod przekazuje się SMS-em lub komunikatorem.
  Konta tworzy serwer kluczem administracyjnym Supabase (`SUPABASE_SECRET_KEY` z integracji Vercel); bez niego
  zaproszenie przechodzi w zwykłą rejestrację z potwierdzeniem e-mail.
- **Wygląd stron – poprawka 2026-12-15.** W etapie 1 panel był budowany **bez stylów** (brak reguły Tailwind dla
  Turbopack w `next.config.ts`); testy E2E tego nie wykryły, bo sprawdzały tylko odpowiedzi serwera. Naprawione,
  wygląd sprawdzony na zrzutach ekranu (iPhone: logowanie, obchód, formularz punktu; komputer: pulpit).
- **Wersja przeglądarkowa (Safari)** nie ma powiadomień push, a pracy bez sieci używa tylko w otwartym obchodzie
  (kolejka w IndexedDB). Safari może skasować dane strony po ok. 7 dniach nieużywania – niewysłane wpisy
  trzeba wysłać wcześniej (aplikacja pokazuje licznik „Do wysłania”).

- **Asystent AI na produkcji** wymaga ustawienia `AI_GATEWAY_MODEL` w projekcie Vercel (oraz kredytów AI Gateway –
  patrz [docs/INSTALL.md](docs/INSTALL.md#ai)). Bez tej zmiennej karty AI są ukryte (nie ma martwych przycisków).
  Jakość szkiców zależy od wybranego modelu i nie była oceniana.
- **Raporty e-mailem według harmonogramu** – jeszcze nie zrobione (etap 3, dalsza część).

## Wdrożenie demo (2026-12-15)
Projekt Vercel (plan Hobby) z bazą Supabase Free we Frankfurcie, podłączoną przez integrację Vercel Marketplace.
Każdy push do `main` wdraża panel i migracje bazy automatycznie.

## Kody QR – ważne ograniczenie
Statyczny kod QR można skopiować (sfotografować i wydrukować). System to utrudnia i wykrywa (skan tylko aparatem
w aplikacji, czasy skanów, minimalne czasy, nietypowa kolejność, pytania losowe, opcjonalne zdjęcie, wymiana kodów),
ale nie da pełnej gwarancji obecności. Silniejsze potwierdzenie: tagi NFC z kryptograficznym podpisem (etap 3).

## Następny etap
Patrz [ROADMAP.md](ROADMAP.md): push FCM/APNs, oznaczanie zdjęć i instrukcje w aplikacji Flutter, raporty e-mailem, mapa zakładu, import PDF/Word i głos dla AI.

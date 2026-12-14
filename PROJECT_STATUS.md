# Status projektu – 2026-12-14, etap 1 (MVP)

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

## Czego NIE dało się sprawdzić w tym środowisku

- **Kompilacja iOS i Android.** Brak Xcode (wymaga macOS) i brak Android SDK w kontenerze. Kod przechodzi analizę
  i testy, ale aplikacji nie zbudowano ani nie uruchomiono na telefonie. Procedura: [docs/MOBILE_BUILD.md](docs/MOBILE_BUILD.md).
  Do sprawdzenia na urządzeniu: skaner QR (mobile_scanner), aparat (image_picker), szyfrowana baza (SQLCipher),
  Keychain/Keystore, podpis palcem, działanie bez zasięgu.
- **Powiadomienia push (FCM/APNs).** Nie zaimplementowane w tym etapie. Powiadomienia działają w panelu web
  (lista, licznik, realtime). Kolumny `push_status` i tabela `devices.push_token` są przygotowane – etap 2.
- **Wysyłka e-maili z zaproszeniami** działa tylko po ustawieniu `SUPABASE_SERVICE_ROLE_KEY` i SMTP w Supabase;
  bez tego panel pokazuje link i kod jednorazowy do przekazania osobiście (to przetestowano).
- **Wygląd stron w przeglądarce** – E2E sprawdza odpowiedzi serwera i brak błędów, nie oglądano zrzutów ekranu.

## Kody QR – ważne ograniczenie
Statyczny kod QR można skopiować (sfotografować i wydrukować). System to utrudnia i wykrywa (skan tylko aparatem
w aplikacji, czasy skanów, minimalne czasy, nietypowa kolejność, pytania losowe, opcjonalne zdjęcie, wymiana kodów),
ale nie da pełnej gwarancji obecności. Silniejsze potwierdzenie: tagi NFC z kryptograficznym podpisem (etap 3).

## Następny etap
Patrz [ROADMAP.md](ROADMAP.md): push FCM/APNs, edytor zdjęć z adnotacjami, asystent AI, raporty PDF/Excel/CSV.

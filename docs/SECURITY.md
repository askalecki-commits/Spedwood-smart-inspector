# Bezpieczeństwo, prywatność i zabezpieczenia przed fikcyjnymi obchodami

## Dostęp
- 11 ról, 16 uprawnień (`role_permissions`). Uprawnienia sprawdza baza (RLS i funkcje), a nie interfejs.
- Użytkownik nie może sam zmienić swojej roli ani statusu; tylko super administrator nadaje rolę super administratora.
- Dezaktywacja odbiera dostęp, ale zachowuje historię (wyniki, niezgodności, audyt).
- Zaproszenia: link lub 10-znakowy kod jednorazowy z terminem ważności; w bazie tylko skrót SHA-256.
- Klucze: w kodzie brak kluczy i haseł. Klucz publiczny (anon) jest bezpieczny w przeglądarce i aplikacji – dostęp
  ogranicza RLS. Klucz `service_role` tylko po stronie serwera i tylko opcjonalnie.
- Nagłówki bezpieczeństwa (HSTS, X-Frame-Options, nosniff, Permissions-Policy), walidacja danych (zod) w akcjach.

## Kody QR
- Zawartość: `https://<aplikacja>/q/<losowy 128-bitowy token>`. Brak danych firmy, nazw, numerów.
- Zeskanowanie przez osobę spoza firmy nie ujawnia niczego (`resolve_qr` zwraca pusty wynik, strona wymaga logowania).
- Kod można unieważnić i wymienić (np. zniszczona lub skopiowana etykieta); stary kod przestaje być akceptowany po 24 h.

## Zabezpieczenia przed fikcyjnymi obchodami
| Mechanizm | Gdzie |
|---|---|
| Skan tylko aparatem w aplikacji, bez wczytywania z galerii | aplikacja + `scan_method` sprawdzany w `sync_walk` |
| Zdjęcia tylko z aparatu | aplikacja (`ImageSource.camera`) |
| Czas skanowania, rozpoczęcia i zakończenia każdego punktu | `walk_point_results` |
| Zbyt krótki obchód (procent czasu przewidywanego) | flaga `short_duration` |
| Zbyt krótka kontrola punktu / zbyt szybkie przejście między punktami | flagi `point_too_fast`, `implausible_sequence` |
| Kolejność niezgodna z trasą | flaga `out_of_order` (lub blokada w aplikacji przy wymuszonej kolejności) |
| Skan unieważnionego kodu | flaga `revoked_qr` / odrzucenie |
| Różnica zegara telefonu i serwera, wykonanie poza oknem czasowym | flagi `clock_skew`, `outside_window` |
| Losowe pytania kontrolne | pula pytań losowanych dla każdego obchodu |
| Wymagane zdjęcie (zawsze lub przy NOK) | ustawienie punktu |
| Pełny dziennik audytowy | `audit_log` (zmiany 22 tabel + konflikty synchronizacji) |

Progi ustawia administrator w **Ustawienia → Zabezpieczenia**. Flagi widać na liście i karcie obchodu.

**Ograniczenie:** statyczny kod QR można skopiować. Powyższe mechanizmy utrudniają i ujawniają nadużycia,
ale nie dają pewności fizycznej obecności. Docelowo: tagi NFC z podpisem kryptograficznym (ROADMAP, etap 3).

## Prywatność (RODO)
- Brak ciągłego śledzenia lokalizacji. Opcjonalna weryfikacja położenia tylko w chwili kontroli (wyłączona domyślnie).
- Identyfikator urządzenia to losowy identyfikator instalacji, nie identyfikator sprzętu.
- Okresy przechowywania zdjęć i dziennika audytowego ustawia administrator (automatyczne usuwanie – etap 3).
- Dane na telefonie: baza szyfrowana SQLCipher, klucz w Keychain (iOS) / Keystore (Android).

## Zgodność z normami
System wspiera dokumentowanie procesów (instrukcje, audyty, niezgodności, działania korygujące), ale **nie deklaruje
zgodności z ISO 9001 / 14001 / 45001 ani certyfikacji**. Ocena zgodności należy do zakładu i jednostki certyfikującej.

## AI
Treści wygenerowane przez AI są oznaczane `ai_generated` i wymagają zatwierdzenia przez drugą osobę –
AI nie może samodzielnie zatwierdzić procedury bezpieczeństwa (wymuszone w bazie). Znacznika nie da się zdjąć
(trigger `app.sticky_ai_flag`), więc edycja szkicu nie „wybiela” jego pochodzenia.
- Klucz AI nie jest w kodzie: na Vercelu OIDC, poza nim `AI_GATEWAY_API_KEY` w zmiennych środowiskowych.
- Każde zapytanie jest zapisywane w `ai_requests` (kto, rodzaj, model, tokeny, wynik) – bez treści; wpisów nie
  można zmienić ani usunąć. Limit dobowy na firmę (`AI_DAILY_LIMIT`).
- Do modelu trafiają tylko dane wpisane w formularzu (notatki, zdjęcia, treść tłumaczonej instrukcji) – nie wysyłaj
  danych osobowych. Dostawca modelu zależy od wybranego `AI_GATEWAY_MODEL`.

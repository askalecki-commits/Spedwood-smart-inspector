# Changelog

## [0.6.0] – 2026-12-17 – Instalacja na własnym serwerze firmy

### Dodano
- **Pakiet `deploy/selfhost/`**: cała aplikacja na serwerze firmy w Dockerze – panel, PostgreSQL 17 i usługi Supabase
  (logowanie, API, realtime, pliki) oraz Caddy jako brama HTTPS pod jednym adresem. Certyfikat: własny urząd
  certyfikacji serwera (bez internetu), certyfikat firmowy z plików albo Let's Encrypt.
- **`spedwood.sh`**: `install` (generuje hasła i klucze, buduje, wgrywa strukturę bazy), `backup` (baza + zdjęcia,
  rotacja, opcjonalna kopia na udział sieciowy), `install-backup-cron`, `restore`, `update`, `copy-from-cloud`
  (przenosi wszystkie dane, konta z hasłami i zdjęcia z Supabase Cloud, porównuje liczby wierszy i plików).
- **Instrukcja dla informatyka** [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md): Hyper-V na Windows Server, Ubuntu,
  Docker, DNS, certyfikat na iPhonie/Androidzie/Windows, przeniesienie danych, kopie, aktualizacje.

### Zmieniono
- Serwer panelu może łączyć się z Supabase adresem wewnętrznym (`SUPABASE_INTERNAL_URL`), zachowując nazwę ciasteczka
  sesji przeglądarki; bez tej zmiennej (Vercel) nic się nie zmienia.
- `deploy-db.mjs` obsługuje `sslmode=disable` (baza w sieci Dockera); `e2e-local.mjs` działa z dowolnym adresem API.

## [0.5.1] – 2026-12-17 – Dodawanie pracowników bez e-maila

### Naprawiono
- Link z e-maila z zaproszeniem nie otwierał strony (e-mail Supabase prowadził na adres z ustawień projektu Supabase
  i zakładał konto bez hasła). Panel nie wysyła już tego e-maila: zaproszenie to link + kod, a pracownik na stronie
  zaproszenia ustawia hasło i od razu wchodzi – konto powstaje już potwierdzone. Konta bez hasła z wcześniejszych
  e-maili są „naprawiane” przy przyjęciu zaproszenia.

### Dodano
- **Użytkownicy → Dodaj pracownika ręcznie**: imię i nazwisko, login (np. jan.kowalski) lub e-mail, hasło, rola, dział.
  Konto działa od razu. Login bez „@” jest zapisywany jako adres w domenie `login.spedwood.local` (nic tam nie jest wysyłane).
- **Ustaw hasło** przy pracowniku (np. zapomniane hasło) – tylko dla osób należących wyłącznie do tej firmy.
- Logowanie: pole „E-mail lub login”. Po zalogowaniu pracownik trafia od razu do widoku obchodu.

### Usunięto
- Przycisk „Wyślij link logowania” (wymagał poprawnej konfiguracji adresów w Supabase; nie działał na produkcji).


## [0.5.0] – 2026-12-17 – Prawdziwe dane i pakiet „Obchód BHP i ppoż”

### Dodano
- **Ustawienia → Prawdziwe dane firmy**: superadministrator tworzy osobną, prawdziwą firmę (nie demo) i od razu się do
  niej przełącza. Dane demo zostają nietknięte w swojej firmie (RPC `create_organization`).
- **Pakiet „Obchód BHP i ppoż”** (RPC `install_hse_fire_pack`, treść w `app.hse_fire_pack()`): 10 typów punktów
  (gaśnica, hydrant wewnętrzny, wyjście i droga ewakuacyjna, rozdzielnica / wyłącznik prądu, apteczka, maszyna /
  stanowisko, pył drzewny i odciągi, drogi komunikacyjne i wózki, regały i składowanie, butle gazowe i ładowanie wózków).
  Każdy typ ma checklistę z podpowiedzią „jak sprawdzić” przy każdym pytaniu i instrukcję dla pracownika „co zrobić po
  zeskanowaniu kodu”. Do tego instrukcja całego obchodu OB-BHP-00 i trasa „Obchód BHP i ppoż”.
  Instrukcje przygotował Claude (znacznik AI) i czekają **do zatwierdzenia przez człowieka** – nic nie jest zatwierdzane automatycznie.
- **Punkty kontrolne → Szybkie dodawanie punktów** (`/control-points/quick`, RPC `quick_add_control_points`):
  typ punktu + lista nazw (jedna w linii) + miejsce → punkty z kodami (np. GAS-01), checklistą, instrukcją, kodem QR
  i dopisaniem do trasy obchodu. Link „Drukuj kody QR” zaznacza wszystkie jeszcze niedrukowane kody.

### Zmieniono
- Bez zapisanego wyboru firmy aplikacja otwiera prawdziwą firmę zamiast demonstracyjnej.


## [0.4.2] – 2026-12-15

### Zmieniono
- Serwer panelu działa we Frankfurcie (`fra1`), obok bazy danych. Wcześniej działał w USA (`iad1`), przez co każde
  kliknięcie czekało na kilka zapytań przez Atlantyk.

## [0.4.1] – 2026-12-15

### Naprawiono
- Kod QR instrukcji, która nie jest zatwierdzona (szkic), pokazywał pracownikowi błąd 404. Teraz telefon wyjaśnia, że
  instrukcja nie jest jeszcze dostępna i trzeba zgłosić to przełożonemu.

## [0.4.0] – 2026-12-15 – Oznaczanie zdjęć i instrukcje na telefonie (Safari)

### Dodano
- Edytor oznaczeń zdjęć w widoku obchodu (`/inspect`): strzałka, ramka, koło, tekst, numerowane znaczniki,
  4 kolory, cofnij. Oznaczenia są wtapiane w zdjęcie przed wysłaniem; „Bez oznaczeń” zostawia oryginał.
- Instrukcje dla pracownika na telefonie: `/inspect/instructions` (lista, wyszukiwanie, filtr maszyny),
  `/inspect/instructions/<id>` (zatwierdzona rewizja, potwierdzenie zapoznania), `/inspect/scan` (skan dowolnego kodu firmy).
- Kod QR otwarty przez pracownika prowadzi do widoku telefonu: instrukcja, instrukcje maszyny lub instrukcja punktu.
- W obchodzie punkt z przypisaną instrukcją ma przycisk otwierający instrukcję.

### Zmieniono
- Pracownik bez dostępu do pulpitu trafia na `/inspect` zamiast `/walks`.
- Build podglądów (PR) na Vercelu nie wdraża już migracji do wspólnej bazy.

 – 2026-12-15 – Raporty i asystent AI

### Dodano
- **Raporty** (`/reports`, uprawnienie `reports.view`): okres i dział, wskaźniki obchodów, kontroli i niezgodności,
  Pareto punktów i działów, trend NOK tydzień po tygodniu, listy obchodów i niezgodności. Eksport PDF (A4, logo),
  Excel (6 arkuszy z filtrami) i CSV (UTF-8, średnik, ochrona przed formułami). Funkcja bazy `report_summary`.
- **Asystent AI** (Vercel AI Gateway, model z `AI_GATEWAY_MODEL`): szkic instrukcji z notatek i zdjęć, tłumaczenie
  instrukcji na EN/UK/DE (nowa instrukcja-szkic), propozycje pozycji checklisty. Limit `AI_DAILY_LIMIT` zapytań na
  firmę na dobę, dziennik `ai_requests`, status w Ustawieniach. Bez konfiguracji funkcje AI są ukryte.
- Baza: znacznik `ai_generated` nie może zostać zdjęty; szkic AI zatwierdza zawsze inna osoba niż autor.

 – 2026-12-15 – Obchody w przeglądarce telefonu (iPhone / Safari)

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

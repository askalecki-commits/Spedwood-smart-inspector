# Szacunkowe koszty utrzymania

Ceny katalogowe sprawdzone 2026-12-14 (USD, netto); mogą się zmienić – sprawdź przed decyzją.

| Pozycja | Koszt | Uwagi |
|---|---|---|
| Supabase Pro | od 25 USD / mies. | 8 GB bazy, 100 GB plików, 100 000 aktywnych użytkowników, 250 GB transferu, kopie dzienne 7 dni; nadwyżka plików ok. 0,021 USD/GB, transfer 0,09 USD/GB |
| Supabase PITR (opcjonalnie) | 100 USD / mies. za 7 dni | odtworzenie bazy do dowolnej chwili |
| Hosting panelu (VPS 2 vCPU / 4 GB lub podobny) | ok. 10–40 USD / mies. | lub Vercel / inny hosting Node.js |
| Domena + certyfikat TLS | ok. 15 USD / rok | certyfikat Let's Encrypt bezpłatny |
| Apple Developer Program | 99 USD / rok | wymagane do TestFlight, App Store i Apple Business Manager (firma: numer D-U-N-S) |
| Google Play Console | jednorazowa opłata rejestracyjna (25 USD) | lub dystrybucja przez MDM bez Google Play |
| SMTP (zaproszenia, powiadomienia e-mail) | 0–20 USD / mies. | zależnie od dostawcy i liczby e-maili |
| Push (FCM) | bez opłat | etap 2 |
| AI (etap 4) | wg zużycia u wybranego dostawcy | klucz w zmiennych środowiskowych |

**Przykład: jeden zakład, 50–150 użytkowników, ok. 20 GB zdjęć rocznie:** ok. 50–80 USD miesięcznie
+ 99 USD rocznie (Apple) + jednorazowo 25 USD (Google).

Szacunek pamięci zdjęć: zdjęcie z aplikacji ok. 0,3–0,6 MB (1920 px, jakość 80%). 100 zdjęć dziennie ≈ 15–20 GB rocznie.

Źródła: supabase.com/pricing, developer.apple.com/support/enrollment.

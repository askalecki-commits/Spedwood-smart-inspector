# Instrukcja administratora i kierownika (panel web)

## Pierwsza konfiguracja (kolejność)
1. **Ustawienia → Firma**: nazwa, strefa czasowa, język domyślny, logo (trafia na PDF instrukcji i etykiety QR).
2. **Ustawienia → Zabezpieczenia**: minimalny czas obchodu (% czasu przewidywanego), minimalny czas kontroli punktu
   i między punktami, czas powiadomienia przed obchodem, eskalacja niezgodności, okresy przechowywania danych.
3. **Struktura zakładu**: działy → lokalizacje (hale, strefy, magazyny) → maszyny → zmiany → zespoły.
4. **Użytkownicy → Zaproś pracownika**: e-mail (jeśli skonfigurowano SMTP) albo link / kod jednorazowy do
   przekazania osobiście. Rola decyduje o uprawnieniach. Dezaktywacja zachowuje historię.
5. **Checklisty**: pytania (13 typów: tak/nie, OK/NOK, wybór, liczba, temperatura, ciśnienie, wymiar, ocena, tekst,
   zdjęcie, podpis, skan kodu…), zakresy min/max, pytania warunkowe, waga do punktacji, pula pytań losowych,
   „zdjęcie przy niezgodności”.
6. **Punkty kontrolne**: kod, nazwa, lokalizacja, maszyna, checklista, zakres kontroli, zdjęcie miejsca i wzorcowe,
   wymagania (zdjęcie zawsze / przy NOK, komentarz przy NOK), przewidywany czas. Kod QR powstaje automatycznie.
7. **Kody QR**: zaznacz punkty → rozmiar etykiety → **Drukuj PDF (A4)**. Zniszczony lub podejrzany kod: na karcie
   punktu „Wymień kod” (stary przestaje działać). Kody mają stałe identyfikatory – ponowny wydruk daje ten sam kod.
8. **Trasy obchodów**: typ obchodu (można dodać własny), punkty w kolejności, wymagane/opcjonalne,
   wymuszenie kolejności, przewidywany czas.
9. **Harmonogramy**: trasa + częstotliwość (co godzinę, dziennie, na zmianę, tygodniowo, miesięcznie, dni robocze,
   przed/po produkcji) + przypisanie (osoba, rola, zespół, dział, zmiana) + okno wykonania i tolerancja + osoba do eskalacji.
   Obchody generują się automatycznie co 10 minut; przycisk na pulpicie generuje je od razu.

## Instrukcje
Nowa instrukcja → treść (cel, środki ochrony, zagrożenia, kroki ze zdjęciami, dobre/złe przykłady) → **Wyślij do
zatwierdzenia** → zatwierdza osoba z uprawnieniem. Instrukcje BHP, awaryjne, obsługi maszyn, TPM, SMED oraz
szkice AI musi zatwierdzić **inna osoba** niż autor. Po zatwierdzeniu: PDF A4/A3 z logo i kodem QR,
potwierdzenia zapoznania pracowników. Zmiana = nowa rewizja (historia zachowana).

## Codzienna praca
- **Pulpit**: obchody zaplanowane / w toku / wykonane / pominięte, niezgodności, ostatnie skany, wykonanie w czasie,
  ostatnia synchronizacja urządzeń. Odświeża się na żywo.
- **Obchody**: filtr, szczegóły z odpowiedziami, zdjęciami i **flagami** (zbyt krótki, zbyt szybkie przejścia,
  kolejność, unieważniony kod, zegar, poza oknem). Obchód ad hoc dla wybranej osoby.
- **Niezgodności**: NOK / wymaga naprawy / krytyczne z obchodu tworzą zgłoszenie automatycznie. Przypisz osobę i
  termin, opisz przyczynę (5 x Dlaczego), działania korygujące i zapobiegawcze, zdjęcia po naprawie; zamknięcie
  wymaga weryfikacji. Przeterminowane eskalują się automatycznie. Powtarzające się (90 dni) są oznaczone.
- **Dziennik audytowy**: kto, co i kiedy zmienił (filtr po obiekcie).

## Dane DEMO
Organizacja „SPEDWOOD [DEMO]” zawiera przykładowe dane oznaczone „[DEMO]”. Wymagają one dostosowania
do rzeczywistych warunków zakładu przed użyciem produkcyjnym.

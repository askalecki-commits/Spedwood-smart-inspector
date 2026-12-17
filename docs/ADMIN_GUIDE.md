# Instrukcja administratora i kierownika (panel web)

## Start na prawdziwych danych (najkrótsza droga)
1. **Ustawienia → Prawdziwe dane firmy**: wpisz nazwę firmy, zostaw zaznaczony pakiet „Obchód BHP i ppoż”, „Utwórz firmę”.
   Dane demo zostają w osobnej firmie; między firmami przełączasz się listą w menu.
2. **Punkty kontrolne → Szybkie dodawanie punktów**: wybierz typ (np. „GAS · Gaśnica przenośna”), wpisz miejsce
   i nazwy punktów – jedna w linii. Powtórz dla każdego typu. Punkty trafiają do trasy „Obchód BHP i ppoż”.
3. **Instrukcje**: przeczytaj instrukcje z pakietu (oznaczone AI), popraw pod zakład i **zatwierdź**. Do tego czasu
   pracownik ich nie widzi na telefonie.
4. **Kody QR** (link „Drukuj kody QR” po dodaniu punktów): arkusz A4, naklej przy punktach.
5. **Obchody → Nowy obchód** (trasa „Obchód BHP i ppoż”, osoba, termin) – albo harmonogram.

### Wózki widłowe – codzienna kontrola przez operatora
- Pakiet zawiera typ punktu **WOZ · Wózek widłowy – obsługa codzienna** (20 pytań OK/NOK z podpowiedziami),
  instrukcję **BHP-WOZ** „Codzienna obsługa wózka widłowego – kontrola przed pracą” i trasę
  „Codzienna obsługa wózka widłowego”. Firmy założone wcześniej z pakietem BHP i ppoż dostały go automatycznie.
- Szybkie dodawanie: typ WOZ, nazwy wózków (np. „Wózek Linde H25 nr 1”) – trasa przełącza się sama na
  „Codzienna obsługa wózka widłowego”. Kod QR naklej na wózku (np. przy fotelu operatora).
- Instrukcję BHP-WOZ porównaj z instrukcją producenta wózków i zatwierdź (zatwierdza człowiek, nie AI).
- Gdy każdy wózek ma innego operatora: trasa z jednym wózkiem na operatora (Trasy → nowa trasa, punkt WOZ-xx)
  i **Harmonogram** „co zmianę” przypisany do tego operatora. Wynik „Zagrożenie krytyczne” = wózek nie wyjeżdża.

## Pierwsza konfiguracja (kolejność)
1. **Ustawienia → Firma**: nazwa, strefa czasowa, język domyślny, logo (trafia na PDF instrukcji i etykiety QR).
2. **Ustawienia → Zabezpieczenia**: minimalny czas obchodu (% czasu przewidywanego), minimalny czas kontroli punktu
   i między punktami, czas powiadomienia przed obchodem, eskalacja niezgodności, okresy przechowywania danych.
3. **Struktura zakładu**: działy → lokalizacje (hale, strefy, magazyny) → maszyny → zmiany → zespoły.
4. **Użytkownicy → Dodaj pracownika ręcznie**: imię i nazwisko, login (np. jan.kowalski) lub e-mail, hasło, rola –
   konto działa od razu, przekaż login i hasło. Albo **Zaproś pracownika**: link / kod do przekazania SMS-em; pracownik
   sam ustawia hasło. Zapomniane hasło: „Ustaw hasło” przy pracowniku. Rola decyduje o uprawnieniach. Dezaktywacja zachowuje historię.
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

### Asystent AI (jeśli włączony)
- W instrukcji (szkic lub odrzucona rewizja): karta **Asystent AI** – wpisz notatki, dodaj do 3 zdjęć, AI wypełni
  cel, zagrożenia, środki ochrony i kroki. Zastępuje bieżącą treść szkicu (przed tym pyta).
- **Tłumaczenie**: tworzy nową instrukcję-szkic z numerem `<numer>-EN/UK/DE`; kroki i zdjęcia są zachowane.
- W checkliście: **Zaproponuj pozycje** – AI dopisuje pozycje na końcu, do sprawdzenia i poprawienia.
- Wszystko z AI jest oznaczone „AI” i **musi zatwierdzić inna osoba niż autor** – także instrukcje spoza BHP.
  AI nie deklaruje zgodności z normami; zawsze sprawdź dane techniczne, przepisy i środki ochrony.
- Ustawienia → **Asystent AI**: model, liczba zapytań dziś i limit dobowy.

## Codzienna praca
- **Pulpit**: obchody zaplanowane / w toku / wykonane / pominięte, niezgodności, ostatnie skany, wykonanie w czasie,
  ostatnia synchronizacja urządzeń. Odświeża się na żywo.
- **Obchody**: filtr, szczegóły z odpowiedziami, zdjęciami i **flagami** (zbyt krótki, zbyt szybkie przejścia,
  kolejność, unieważniony kod, zegar, poza oknem). Obchód ad hoc dla wybranej osoby.
- **Niezgodności**: NOK / wymaga naprawy / krytyczne z obchodu tworzą zgłoszenie automatycznie. Przypisz osobę i
  termin, opisz przyczynę (5 x Dlaczego), działania korygujące i zapobiegawcze, zdjęcia po naprawie; zamknięcie
  wymaga weryfikacji. Przeterminowane eskalują się automatycznie. Powtarzające się (90 dni) są oznaczone.
- **Raporty**: wybierz okres (do 400 dni) i dział. Wskaźniki obchodów, kontroli i niezgodności, Pareto punktów i
  działów, trend NOK tydzień po tygodniu. Eksport: PDF (podsumowanie), Excel (wszystkie arkusze), CSV.
- **Dziennik audytowy**: kto, co i kiedy zmienił (filtr po obiekcie).

## Dane DEMO
Organizacja „SPEDWOOD [DEMO]” zawiera przykładowe dane oznaczone „[DEMO]”. Wymagają one dostosowania
do rzeczywistych warunków zakładu przed użyciem produkcyjnym. Do pracy na prawdziwych danych utwórz osobną firmę
(patrz „Start na prawdziwych danych”) – demo pozostaje bez zmian.

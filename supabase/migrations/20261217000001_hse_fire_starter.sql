-- Migration 20261217000001: real company start + "Obchód BHP i ppoż" starter pack.
--
-- * public.create_organization(): a super administrator creates a REAL organization (is_demo = false) next to the
--   demo one and becomes its super administrator. Demo data stays untouched in its own organization.
-- * public.install_hse_fire_pack(): checklist per point type (extinguisher, hydrant, escape route, …), a worker
--   instruction per point type and a walk instruction. The instructions are prepared by Claude (ai_generated = true)
--   and wait IN REVIEW: a human with instructions.approve must read and approve them (never auto-approved).
-- * public.quick_add_control_points(): many control points of one type at once (one name per line), linked to the
--   type's checklist + instruction, optionally appended to a walk template. QR codes are issued by the existing trigger.

alter table public.checklist_templates
  add column code_prefix text check (code_prefix is null or code_prefix ~ '^[A-Z0-9]{1,8}$'),
  add column default_instruction_id uuid references public.instructions(id) on delete set null,
  add column default_point_seconds integer check (default_point_seconds is null or default_point_seconds between 5 and 86400);

comment on column public.checklist_templates.code_prefix is 'Default code prefix for control points of this type (quick add), e.g. GAS → GAS-01';
comment on column public.checklist_templates.default_instruction_id is 'Instruction linked to new control points of this type (quick add)';

-- ---------------------------------------------------------------------------
-- Content of the pack. Basis: Polish general OHS rules (rozporządzenie MPiPS z 26.09.1997 w sprawie ogólnych
-- przepisów BHP) and fire protection of buildings (rozporządzenie MSWiA z 7.06.2010). It is a STARTING POINT:
-- the plant's OHS specialist has to adapt it to the plant's risk assessment before approving.
-- ---------------------------------------------------------------------------
create or replace function app.hse_fire_pack() returns jsonb
language sql immutable set search_path = '' as $pack$
select $json$
{
  "walk_type": {"code": "hse_fire", "name": "Obchód BHP i ppoż", "color": "#C92A2A"},
  "walk_template": {"name": "Obchód BHP i ppoż", "description": "Obchód kontrolny BHP i ochrony przeciwpożarowej. Przed wyjściem przeczytaj instrukcję OB-BHP-00. Punkty dodaj w: Punkty kontrolne → Szybkie dodawanie punktów."},
  "walk_instruction": {
    "doc": "OB-BHP-00", "title": "Jak przeprowadzić obchód BHP i ppoż", "category": "hse",
    "purpose": "Instrukcja dla osoby wykonującej obchód BHP i ppoż: jak się przygotować, co zrobić przy każdym punkcie po zeskanowaniu kodu QR i jak postępować, gdy coś jest nie tak.",
    "ppe": ["Obuwie ochronne z podnoskiem", "Kamizelka odblaskowa (hale z ruchem wózków)", "Okulary ochronne (strefy maszyn)", "Ochronniki słuchu (strefy głośne)"],
    "hazards": [{"text": "Ruch wózków widłowych na drogach transportowych", "severity": "high"}, {"text": "Ruchome części maszyn", "severity": "high"}, {"text": "Potknięcie na nierównej lub zastawionej drodze", "severity": "medium"}],
    "warnings": ["Podczas obchodu NIE naprawiasz urządzeń ppoż, elektrycznych ani maszyn – tylko sprawdzasz i zgłaszasz.", "Nie wchodź do stref wydzielonych i za osłony maszyn w ruchu.", "Zagrożenie życia lub pożar: przerwij obchód, zaalarmuj (tel. 112 / alarm zakładowy) i powiadom przełożonego."],
    "steps": [
      {"id": "s1", "title": "Przygotowanie", "description": "Naładuj telefon. Otwórz aplikację SPEDWOOD (link z ekranu głównego) i zaloguj się. Na liście „Moje obchody” wybierz „Obchód BHP i ppoż”. Załóż wymagane ŚOI."},
      {"id": "s2", "title": "Podejdź do punktu i zeskanuj kod QR", "description": "Naciśnij „Skanuj kod QR punktu” i skieruj aparat na naklejkę z kodem QR. Kod skanuj zawsze na miejscu – aplikacja zapisuje godzinę skanu. Zniszczona lub brakująca naklejka to też usterka: zgłoś ją w komentarzu.", "warning": "Nie skanuj kodów ze zdjęć ani z kartki – liczy się obecność przy punkcie."},
      {"id": "s3", "title": "Przeczytaj, co sprawdzić", "description": "Po skanie zobaczysz nazwę punktu, przycisk „Instrukcja do tego punktu” (dokładny opis dla tego typu punktu) i listę pytań. Pod każdym pytaniem jest krótka podpowiedź, jak to sprawdzić."},
      {"id": "s4", "title": "Sprawdź i odpowiedz na każde pytanie", "description": "Oceń to, co widzisz teraz, a nie to, co „zwykle jest”. OK = spełnia wymaganie. NOK = nie spełnia. Przy NOK zrób zdjęcie (aplikacja o nie poprosi) i krótko opisz problem, np. „gaśnica zastawiona paletą”.", "good_example": {"text": "„NOK – manometr na czerwonym polu, gaśnica GAS-03 przy bramie 2” + zdjęcie manometru"}, "bad_example": {"text": "„coś nie tak” bez zdjęcia"}},
      {"id": "s5", "title": "Wybierz wynik punktu", "description": "Na dole ekranu wybierz „Wynik kontroli”: OK – wszystko w porządku. „Wymaga naprawy” – usterka bez bezpośredniego zagrożenia. „NOK – niezgodność” – nieprawidłowość do usunięcia. „Zagrożenie krytyczne” – bezpośrednie zagrożenie (np. zablokowane wyjście ewakuacyjne, brak gaśnicy, iskrzenie w rozdzielnicy). „Nie dotyczy” – punkt nie dotyczy dziś (np. wyłączona strefa): podaj powód. Jeśli którekolwiek pytanie ma NOK, wynik OK jest zablokowany.", "warning": "Wynik „Zagrożenie krytyczne” od razu powiadamia przełożonych – przy bezpośrednim zagrożeniu dodatkowo zadzwoń do przełożonego."},
      {"id": "s6", "title": "Proste rzeczy usuń od razu", "description": "Jeśli możesz bezpiecznie usunąć problem od ręki (np. odsunąć wózek sprzed gaśnicy, zamknąć drzwi rozdzielnicy), zrób to, ale i tak zapisz NOK z komentarzem „usunięto na miejscu” i zdjęciem – to pokazuje powtarzające się problemy."},
      {"id": "s7", "title": "Zapisz i idź do następnego punktu", "description": "Naciśnij „Zapisz wynik”. Bez internetu wynik zapisze się w telefonie i wyśle sam, gdy wróci zasięg. Po ostatnim punkcie naciśnij „Zakończ obchód”."},
      {"id": "s8", "title": "Po obchodzie", "description": "Każdy NOK tworzy zgłoszenie w zakładce „Niezgodności” z terminem i osobą odpowiedzialną. Przełożony lub służba BHP przydziela działania naprawcze. Przy kolejnym obchodzie sprawdź, czy usterki zostały usunięte."}
    ]
  },
  "kinds": [
    {
      "key": "GAS", "name": "Gaśnica przenośna", "seconds": 60,
      "items": [
        {"q": "Gaśnica jest na swoim, oznakowanym miejscu", "h": "Wisi na wieszaku lub stoi w stojaku przy znaku gaśnicy. Brak gaśnicy = wynik „Zagrożenie krytyczne”.", "t": "ok_nok"},
        {"q": "Dostęp do gaśnicy jest wolny (min. 1 m przejścia)", "h": "Nic przed nią nie stoi: palety, wózki, odpady. Dojście z każdego miejsca pracy nie dalej niż ok. 30 m.", "t": "ok_nok"},
        {"q": "Znak gaśnicy jest widoczny", "h": "Czerwony znak z gaśnicą, widoczny z drogi komunikacyjnej, niezasłonięty.", "t": "ok_nok"},
        {"q": "Zawleczka i plomba są nienaruszone", "h": "Zawleczka w uchwycie, plomba cała. Zerwana plomba = gaśnica mogła być użyta.", "t": "ok_nok"},
        {"q": "Wskazówka manometru w zielonym polu", "h": "Dotyczy gaśnic z manometrem. Gaśnica bez manometru (np. CO2): zaznacz OK i wpisz w komentarzu „bez manometru”.", "t": "ok_nok"},
        {"q": "Etykieta przeglądu jest aktualna", "h": "Na naklejce/karcie przeglądu data nie starsza niż 12 miesięcy (przegląd co najmniej raz w roku).", "t": "ok_nok"},
        {"q": "Brak uszkodzeń: korozja, pęknięty wąż, nieczytelna instrukcja", "h": "Obejrzyj zbiornik, wąż/dyszę i instrukcję obsługi na etykiecie.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "BHP-GAS", "title": "Kontrola gaśnicy przenośnej", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR przy gaśnicy: sprawdzić, czy gaśnica jest na miejscu, dostępna, sprawna i ma aktualny przegląd.",
        "ppe": ["Obuwie ochronne"],
        "hazards": [{"text": "Gaśnica ciężka – możliwy upadek przy zdejmowaniu z wieszaka", "severity": "low"}],
        "warnings": ["Nie zdejmuj plomby i nie uruchamiaj gaśnicy w ramach kontroli.", "Nie naprawiaj gaśnicy samodzielnie – przegląd i naprawę robi uprawniony serwis."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod przy gaśnicy", "description": "Kod QR jest przy znaku gaśnicy lub na wieszaku. Jeśli gaśnicy nie ma na miejscu – rozejrzyj się w promieniu kilku metrów, a potem wybierz wynik „Zagrożenie krytyczne” i opisz w komentarzu."},
          {"id": "s2", "title": "Miejsce i dostęp", "description": "Sprawdź, czy gaśnica wisi lub stoi na oznaczonym miejscu i czy przed nią jest wolne przejście (min. 1 m). Sprawdź, czy znak gaśnicy jest widoczny z drogi.", "good_example": {"text": "Gaśnica na wieszaku, przed nią pusta, oznakowana przestrzeń"}, "bad_example": {"text": "Gaśnica zastawiona paletami lub stojąca luzem na podłodze w innym miejscu"}},
          {"id": "s3", "title": "Plomba, zawleczka, manometr", "description": "Obejrzyj zawleczkę i plombę – muszą być całe. Odczytaj manometr: wskazówka w zielonym polu. Gaśnice śniegowe (CO2) nie mają manometru – wtedy oceń tylko plombę i stan."},
          {"id": "s4", "title": "Przegląd i stan techniczny", "description": "Odczytaj datę na naklejce przeglądu (nie starsza niż 12 miesięcy). Obejrzyj zbiornik (korozja, wgniecenia), wąż i dyszę (pęknięcia) oraz czy instrukcja na etykiecie jest czytelna."},
          {"id": "s5", "title": "Wynik", "description": "Wszystko w porządku → OK. Zastawiona – odsuń, jeśli możesz bezpiecznie, i zapisz NOK z dopiskiem „usunięto”. Zerwana plomba, manometr poza zielonym polem, przeterminowany przegląd → NOK + zdjęcie. Brak gaśnicy → Zagrożenie krytyczne.", "warning": "Gaśnica z zerwaną plombą lub niskim ciśnieniem może nie zadziałać w pożarze – zgłoś od razu przełożonemu."}
        ]
      }
    },
    {
      "key": "HYD", "name": "Hydrant wewnętrzny", "seconds": 90,
      "items": [
        {"q": "Szafka hydrantowa jest dostępna (nic jej nie zastawia)", "h": "Przed szafką wolne miejsce, drzwiczki dają się otworzyć do końca.", "t": "ok_nok"},
        {"q": "Znak hydrantu jest widoczny", "h": "Znak hydrantu nad lub na szafce, widoczny z drogi.", "t": "ok_nok"},
        {"q": "Szafka jest kompletna i zamknięta, szybka/plomba cała", "h": "Otwórz tylko, jeśli szafka nie jest zaplombowana. Wąż zwinięty, prądownica na miejscu, kluczyk (jeśli jest) przy szafce.", "t": "ok_nok"},
        {"q": "Brak widocznych wycieków i uszkodzeń węża", "h": "Brak wody pod szafką, wąż bez pęknięć i przetarć.", "t": "ok_nok"},
        {"q": "Etykieta przeglądu jest aktualna", "h": "Data przeglądu nie starsza niż 12 miesięcy.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "BHP-HYD", "title": "Kontrola hydrantu wewnętrznego", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR przy hydrancie: sprawdzić dostęp, oznakowanie, kompletność szafki i aktualność przeglądu.",
        "ppe": ["Obuwie ochronne"],
        "hazards": [{"text": "Woda pod ciśnieniem – nie otwieraj zaworu", "severity": "medium"}],
        "warnings": ["Nie otwieraj zaworu hydrantu i nie rozwijaj węża w ramach obchodu.", "Próby ciśnienia i przeglądy wykonuje uprawniony serwis."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod przy szafce", "description": "Kod QR jest na szafce hydrantowej lub obok niej."},
          {"id": "s2", "title": "Dostęp i oznakowanie", "description": "Sprawdź, czy nic nie zastawia szafki i czy drzwiczki otwierają się do końca. Znak hydrantu musi być widoczny z drogi komunikacyjnej."},
          {"id": "s3", "title": "Wyposażenie", "description": "Jeśli szafka nie jest zaplombowana, otwórz ją: wąż zwinięty, bez pęknięć, prądownica na miejscu. Zamknij szafkę po kontroli. Sprawdź, czy pod szafką nie ma wody (wyciek z zaworu)."},
          {"id": "s4", "title": "Przegląd", "description": "Odczytaj datę przeglądu na etykiecie lub w karcie (nie starsza niż 12 miesięcy)."},
          {"id": "s5", "title": "Wynik", "description": "Zastawiona szafka → odsuń przeszkodę, jeśli możesz, i zapisz NOK „usunięto”. Brak węża/prądownicy, wyciek, przeterminowany przegląd → NOK + zdjęcie. Brak dostępu, którego nie da się szybko usunąć → Zagrożenie krytyczne."}
        ]
      }
    },
    {
      "key": "EWA", "name": "Wyjście i droga ewakuacyjna", "seconds": 60,
      "items": [
        {"q": "Droga ewakuacyjna jest drożna na całej szerokości", "h": "Nic nie zwęża przejścia: palety, kartony, wózki, odpady.", "t": "ok_nok"},
        {"q": "Drzwi ewakuacyjne otwierają się łatwo, bez klucza", "h": "Otwórz drzwi od środka. Nie mogą być zamknięte na klucz ani zablokowane.", "t": "ok_nok"},
        {"q": "Za drzwiami jest wolne miejsce (na zewnątrz nic nie blokuje)", "h": "Wyjdź i sprawdź, czy drzwi otwierają się do końca i nic za nimi nie stoi.", "t": "ok_nok"},
        {"q": "Znaki ewakuacyjne są widoczne i wskazują kierunek", "h": "Zielone znaki „wyjście ewakuacyjne” i strzałki kierunku – widoczne, nieuszkodzone.", "t": "ok_nok"},
        {"q": "Oprawy oświetlenia awaryjnego/ewakuacyjnego świecą lub mają zieloną diodę", "h": "Sprawdź oprawy z zielonym znakiem nad drzwiami i na drodze. Zgaszona dioda/oprawa = NOK.", "t": "ok_nok"},
        {"q": "Podłoga bez przeszkód: nie jest śliska, brak progów i dziur", "h": "Rozlane płyny, trociny, uszkodzona posadzka = ryzyko poślizgnięcia przy ewakuacji.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "BHP-EWA", "title": "Kontrola wyjścia i drogi ewakuacyjnej", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR przy wyjściu ewakuacyjnym: sprawdzić, czy w razie pożaru każdy wyjdzie szybko i bezpiecznie.",
        "ppe": ["Obuwie ochronne", "Kamizelka odblaskowa (przy drogach dla wózków)"],
        "hazards": [{"text": "Zablokowana droga ewakuacyjna w razie pożaru", "severity": "high"}, {"text": "Ruch wózków za drzwiami zewnętrznymi", "severity": "medium"}],
        "warnings": ["Zablokowane lub zamknięte na klucz wyjście ewakuacyjne to wynik „Zagrożenie krytyczne” – zgłoś od razu przełożonemu."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod przy wyjściu", "description": "Kod QR jest przy drzwiach ewakuacyjnych (obok klamki lub znaku)."},
          {"id": "s2", "title": "Przejdź drogę do drzwi", "description": "Idąc do wyjścia, sprawdź, czy przejście ma pełną szerokość i nic go nie zwęża. Zwróć uwagę na śliską lub uszkodzoną podłogę."},
          {"id": "s3", "title": "Otwórz drzwi", "description": "Otwórz drzwi od środka – powinny otworzyć się łatwo, bez klucza. Sprawdź, czy z zewnątrz nic ich nie blokuje i czy otwierają się do końca. Zamknij drzwi po sprawdzeniu.", "warning": "Jeśli drzwi mają alarm lub kontrolę dostępu – uprzedź ochronę przed otwarciem."},
          {"id": "s4", "title": "Znaki i oświetlenie awaryjne", "description": "Sprawdź znaki ewakuacyjne (zielone, widoczne, poprawny kierunek) i oprawy oświetlenia awaryjnego: świecą lub mają zapaloną zieloną diodę."},
          {"id": "s5", "title": "Wynik", "description": "Usuń drobne przeszkody, jeśli możesz bezpiecznie, i zapisz NOK „usunięto”. Uszkodzony znak, zgaszona oprawa → NOK. Drzwi zamknięte na klucz lub zablokowane, zastawiona droga, której nie da się udrożnić → Zagrożenie krytyczne."}
        ]
      }
    },
    {
      "key": "ROZ", "name": "Rozdzielnica elektryczna / wyłącznik prądu", "seconds": 60,
      "items": [
        {"q": "Dostęp do rozdzielnicy jest wolny (min. ok. 1 m przed drzwiami)", "h": "Nic nie stoi przed rozdzielnicą, drzwiczki dają się otworzyć.", "t": "ok_nok"},
        {"q": "Drzwi rozdzielnicy są zamknięte, obudowa nieuszkodzona", "h": "Drzwiczki zamknięte (na klucz, jeśli tak ustalono), brak pęknięć i otworów w obudowie.", "t": "ok_nok"},
        {"q": "Oznakowanie jest na miejscu (znak „Uwaga, napięcie”, opis rozdzielnicy)", "h": "Żółty znak ostrzegawczy i opis, co zasila rozdzielnica.", "t": "ok_nok"},
        {"q": "Brak oznak przegrzania: zapach spalenizny, przebarwienia, brzęczenie", "h": "Tylko z zewnątrz! Nie otwieraj rozdzielnicy. Iskrzenie lub dym = wynik „Zagrożenie krytyczne”.", "t": "ok_nok"},
        {"q": "Przeciwpożarowy wyłącznik prądu (jeśli jest) – oznakowany i dostępny", "h": "Czerwony przycisk/wyłącznik z opisem „Przeciwpożarowy wyłącznik prądu”, osłona cała. Jeśli w tym miejscu go nie ma – zaznacz OK.", "t": "ok_nok"},
        {"q": "Brak pyłu i trocin na rozdzielnicy i wokół niej", "h": "Pył drzewny na urządzeniach elektrycznych grozi pożarem.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "BHP-ROZ", "title": "Kontrola rozdzielnicy elektrycznej", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR przy rozdzielnicy: z zewnątrz sprawdzić dostęp, zamknięcie, oznakowanie i oznaki przegrzania.",
        "ppe": ["Obuwie ochronne"],
        "hazards": [{"text": "Porażenie prądem", "severity": "high"}, {"text": "Pożar instalacji elektrycznej", "severity": "high"}],
        "warnings": ["NIE otwieraj rozdzielnicy i niczego w niej nie dotykaj – prace wykonuje tylko elektryk z uprawnieniami.", "Dym, iskrzenie lub zapach spalenizny: odsuń ludzi, powiadom przełożonego i utrzymanie ruchu, w razie pożaru 112."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod przy rozdzielnicy", "description": "Kod QR jest na obudowie lub obok rozdzielnicy. Skanuj z odległości, nie opieraj się o obudowę."},
          {"id": "s2", "title": "Dostęp", "description": "Przed rozdzielnicą musi być wolne miejsce (ok. 1 m), żeby elektryk lub strażak mógł do niej podejść i wyłączyć zasilanie."},
          {"id": "s3", "title": "Obudowa i oznakowanie", "description": "Drzwiczki zamknięte, obudowa cała, znak „Uwaga, napięcie” i opis na miejscu."},
          {"id": "s4", "title": "Oznaki przegrzania i pył", "description": "Powąchaj i posłuchaj: zapach spalenizny, brzęczenie, ciepła obudowa, przebarwienia to sygnały alarmowe. Sprawdź, czy na i wokół rozdzielnicy nie zbiera się pył drzewny.", "warning": "Nie dotykaj gołą ręką elementów, które wyglądają na nadtopione."},
          {"id": "s5", "title": "Wynik", "description": "Zastawiony dostęp – udrożnij, jeśli możesz, i zapisz NOK „usunięto”. Otwarte drzwiczki bez nadzoru, brak oznakowania, pył → NOK + zdjęcie. Oznaki przegrzania, iskrzenie, uszkodzona obudowa z dostępem do części pod napięciem → Zagrożenie krytyczne + telefon do przełożonego."}
        ]
      }
    },
    {
      "key": "APT", "name": "Apteczka / punkt pierwszej pomocy", "seconds": 60,
      "items": [
        {"q": "Apteczka jest na miejscu, oznakowana i dostępna", "h": "Zielony znak z białym krzyżem, apteczka niezastawiona.", "t": "ok_nok"},
        {"q": "Wyposażenie jest kompletne wg spisu", "h": "Porównaj zawartość ze spisem wyposażenia (zwykle w drzwiczkach). Braki wpisz w komentarzu.", "t": "ok_nok"},
        {"q": "Materiały i płyny są w terminie ważności", "h": "Sprawdź daty: płyn do płukania oczu, opatrunki jałowe.", "t": "ok_nok"},
        {"q": "Jest aktualna lista osób do udzielania pierwszej pomocy i telefony alarmowe", "h": "Kartka z nazwiskami i numerami (112, przełożony) w apteczce lub obok.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "BHP-APT", "title": "Kontrola apteczki i punktu pierwszej pomocy", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR przy apteczce: sprawdzić, czy w razie wypadku pomoc jest pod ręką.",
        "ppe": [],
        "hazards": [{"text": "Brak środków pierwszej pomocy w razie wypadku", "severity": "medium"}],
        "warnings": ["W apteczce nie przechowuje się leków doustnych."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod przy apteczce", "description": "Kod QR jest na apteczce lub obok znaku pierwszej pomocy."},
          {"id": "s2", "title": "Miejsce i oznakowanie", "description": "Apteczka na swoim miejscu, oznakowana zielonym znakiem, nic jej nie zastawia."},
          {"id": "s3", "title": "Zawartość", "description": "Otwórz apteczkę i porównaj zawartość ze spisem. Sprawdź terminy ważności płynu do płukania oczu i opatrunków. Zapisz braki w komentarzu, np. „brak 2 opatrunków, rękawiczki”."},
          {"id": "s4", "title": "Lista osób i telefonów", "description": "Sprawdź, czy jest aktualna lista osób przeszkolonych z pierwszej pomocy i numery alarmowe."},
          {"id": "s5", "title": "Wynik", "description": "Braki lub przeterminowane materiały → NOK (uzupełnienie zleca przełożony/BHP). Brak apteczki → Zagrożenie krytyczne."}
        ]
      }
    },
    {
      "key": "MAS", "name": "Maszyna / stanowisko pracy", "seconds": 120,
      "items": [
        {"q": "Osłony i zabezpieczenia są na miejscu i nieuszkodzone", "h": "Osłony pił, pasów, wałów zamocowane. Patrz z bezpiecznej odległości, nie sięgaj za osłony.", "t": "ok_nok"},
        {"q": "Wyłącznik awaryjny STOP jest dostępny i oznakowany", "h": "Czerwony grzybek na żółtym tle, nic go nie zasłania.", "t": "ok_nok"},
        {"q": "Operator stosuje wymagane środki ochrony indywidualnej", "h": "Np. okulary, ochronniki słuchu, rękawice (nie przy wirujących częściach!), obuwie ochronne.", "t": "ok_nok"},
        {"q": "Instrukcja stanowiskowa BHP jest dostępna przy maszynie", "h": "Wywieszona lub w teczce przy stanowisku, czytelna.", "t": "ok_nok"},
        {"q": "Porządek: brak trocin, odpadów i przedmiotów na podłodze wokół maszyny", "h": "Trociny i ścinki grożą poślizgnięciem i pożarem.", "t": "ok_nok"},
        {"q": "Brak wycieków oleju/smaru i nietypowych dźwięków", "h": "Plamy pod maszyną, stuki, piski – zapisz w komentarzu.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "BHP-MAS", "title": "Kontrola BHP maszyny i stanowiska pracy", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR przy maszynie: z bezpiecznej odległości sprawdzić osłony, STOP, ŚOI, instrukcję i porządek.",
        "ppe": ["Okulary ochronne", "Ochronniki słuchu", "Obuwie ochronne"],
        "hazards": [{"text": "Wciągnięcie, pochwycenie przez ruchome części", "severity": "high"}, {"text": "Hałas", "severity": "medium"}, {"text": "Pył drzewny", "severity": "medium"}],
        "warnings": ["Nie sięgaj za osłony i nie dotykaj maszyny w ruchu.", "Nie przerywaj pracy operatora bez potrzeby – przy bezpośrednim zagrożeniu poproś o zatrzymanie maszyny wyłącznikiem STOP."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod przy maszynie", "description": "Kod QR jest na maszynie lub przy stanowisku, w miejscu bezpiecznym do podejścia."},
          {"id": "s2", "title": "Osłony i STOP", "description": "Z bezpiecznej odległości sprawdź, czy osłony są założone i całe, a wyłącznik STOP dostępny i oznakowany.", "good_example": {"text": "Osłona piły opuszczona, materiał podawany popychaczem"}, "bad_example": {"text": "Zdjęta lub podniesiona osłona, ręce w strefie niebezpiecznej"}},
          {"id": "s3", "title": "Operator i ŚOI", "description": "Sprawdź, czy operator ma wymagane ŚOI (okulary, ochronniki słuchu, obuwie). Rękawice nie przy wirujących częściach."},
          {"id": "s4", "title": "Instrukcja i porządek", "description": "Instrukcja stanowiskowa dostępna i czytelna. Wokół maszyny brak trocin, ścinków i przedmiotów na podłodze. Brak wycieków."},
          {"id": "s5", "title": "Wynik", "description": "Drobne braki (porządek, brak instrukcji) → NOK. Brak ŚOI → NOK + rozmowa z operatorem. Zdjęta/uszkodzona osłona, niedziałający lub zasłonięty STOP → Zagrożenie krytyczne: poproś o zatrzymanie maszyny i powiadom przełożonego.", "warning": "Maszyny z uszkodzoną osłoną nie wolno używać do czasu naprawy."}
        ]
      }
    },
    {
      "key": "PYL", "name": "Pył drzewny i odciągi", "seconds": 90,
      "items": [
        {"q": "Brak warstwy pyłu na belkach, maszynach, lampach i podłodze", "h": "Widoczna warstwa pyłu drzewnego (palec zostawia ślad) = NOK. Pył może się zapalić lub wybuchnąć.", "t": "ok_nok"},
        {"q": "Odciąg/odpylacz pracuje, rury i rękawy są szczelne", "h": "Słychać pracę wentylatora, brak dziur i rozłączonych rur, pył nie „ucieka” przy maszynie.", "t": "ok_nok"},
        {"q": "Pojemniki/worki na trociny nie są przepełnione", "h": "Wymiana zgodnie z zasadami działu, trociny nie leżą obok pojemnika.", "t": "ok_nok"},
        {"q": "Brak źródeł zapłonu w pobliżu: palenie, prace spawalnicze bez zezwolenia, gorące powierzchnie", "h": "Prace pożarowo niebezpieczne tylko z pisemnym zezwoleniem.", "t": "ok_nok"},
        {"q": "Oznakowanie stref (zakaz palenia, ewentualnie strefa zagrożenia wybuchem) jest widoczne", "h": "Znaki zakazu palenia i używania otwartego ognia; strefa „Ex” – jeśli wyznaczona.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "PPOZ-PYL", "title": "Kontrola pyłu drzewnego i odciągów", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR w strefie pylącej (piły, szlifierki, linia pelletu, silosy): sprawdzić, czy pył drzewny nie gromadzi się i czy odciągi działają.",
        "ppe": ["Okulary ochronne", "Półmaska przeciwpyłowa (min. FFP2) w strefach pylących", "Ochronniki słuchu"],
        "hazards": [{"text": "Pożar lub wybuch pyłu drzewnego", "severity": "high"}, {"text": "Wdychanie pyłu drzewnego", "severity": "medium"}],
        "warnings": ["Nie zdmuchuj pyłu sprężonym powietrzem – unosi się i tworzy groźną chmurę. Pył usuwa się odkurzaczem przemysłowym.", "Tlące się trociny, dym, zapach spalenizny przy odpylaczu: zaalarmuj, nie otwieraj odpylacza."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod w strefie", "description": "Kod QR jest przy maszynie z odciągiem, odpylaczu lub w wyznaczonym miejscu strefy."},
          {"id": "s2", "title": "Oceń ilość pyłu", "description": "Popatrz na powierzchnie poziome: belki, obudowy maszyn, lampy, parapety, podłogę. Jeśli palec zostawia wyraźny ślad w pyle – to NOK."},
          {"id": "s3", "title": "Odciągi", "description": "Sprawdź, czy odciąg pracuje, czy rury i rękawy są całe i połączone, czy pojemniki/worki na trociny nie są przepełnione."},
          {"id": "s4", "title": "Źródła zapłonu i oznakowanie", "description": "Sprawdź, czy nikt nie pali, nie ma prac spawalniczych bez zezwolenia i gorących powierzchni przy pyle. Znaki zakazu palenia widoczne."},
          {"id": "s5", "title": "Wynik", "description": "Nagromadzony pył, nieszczelny odciąg, przepełnione pojemniki → NOK + zdjęcie. Tlenie, dym, iskry, prace pożarowo niebezpieczne bez zezwolenia → Zagrożenie krytyczne i natychmiastowe powiadomienie przełożonego.", "warning": "Pożar – alarm, 112, ewakuacja zgodnie z instrukcją bezpieczeństwa pożarowego."}
        ]
      }
    },
    {
      "key": "KOM", "name": "Drogi komunikacyjne i ruch wózków", "seconds": 90,
      "items": [
        {"q": "Drogi dla pieszych i wózków są oznakowane (linie, znaki)", "h": "Linie na posadzce widoczne, nie starte.", "t": "ok_nok"},
        {"q": "Drogi są wolne od składowanych materiałów", "h": "Palety i materiały stoją w polach odkładczych, nie na drodze.", "t": "ok_nok"},
        {"q": "Posadzka jest równa i czysta (bez dziur, rozlanych płynów)", "h": "Dziury, odspojone płyty, olej, trociny = NOK.", "t": "ok_nok"},
        {"q": "Lustra na skrzyżowaniach i ostrzeżenia są na miejscu", "h": "Jeśli stosowane: lustra czyste i nieuszkodzone.", "t": "ok_nok"},
        {"q": "Kierowcy wózków jeżdżą bezpiecznie (prędkość, ładunek, brak pasażerów)", "h": "Obserwuj kilka minut. Wózek nie przewozi osób, ładunek nie zasłania widoku.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "BHP-KOM", "title": "Kontrola dróg komunikacyjnych i ruchu wózków", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR na drodze komunikacyjnej: sprawdzić oznakowanie, drożność, stan posadzki i zachowanie kierowców wózków.",
        "ppe": ["Kamizelka odblaskowa", "Obuwie ochronne"],
        "hazards": [{"text": "Potrącenie przez wózek widłowy", "severity": "high"}, {"text": "Poślizgnięcie, potknięcie", "severity": "medium"}],
        "warnings": ["Stój w bezpiecznym miejscu, poza torem jazdy wózków. Nawiąż kontakt wzrokowy z kierowcą."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod przy drodze", "description": "Kod QR jest na słupie lub ścianie przy drodze, poza torem jazdy."},
          {"id": "s2", "title": "Oznakowanie i drożność", "description": "Sprawdź linie i znaki. Czy materiały stoją w wyznaczonych polach, a nie na drodze?"},
          {"id": "s3", "title": "Posadzka", "description": "Szukaj dziur, odspojonych płyt, rozlanych płynów, trocin."},
          {"id": "s4", "title": "Ruch wózków", "description": "Przez kilka minut obserwuj ruch: prędkość, widoczność ładunku, brak pasażerów, używanie sygnału na skrzyżowaniach."},
          {"id": "s5", "title": "Wynik", "description": "Starte oznakowanie, materiały na drodze, uszkodzona posadzka → NOK. Niebezpieczna jazda → NOK + rozmowa z kierowcą i przełożonym. Bezpośrednie zagrożenie potrąceniem → Zagrożenie krytyczne."}
        ]
      }
    },
    {
      "key": "REG", "name": "Regały i składowanie", "seconds": 90,
      "items": [
        {"q": "Regał ma tabliczkę z dopuszczalnym obciążeniem", "h": "Tabliczka na regale, czytelna.", "t": "ok_nok"},
        {"q": "Brak uszkodzeń: wygięte słupy, belki, brak zabezpieczeń belek", "h": "Odbicia od wózków, pęknięcia, brak zawleczek belek. Mocno wygięty słup = Zagrożenie krytyczne.", "t": "ok_nok"},
        {"q": "Ładunki ułożone stabilnie, nie wystają, palety nieuszkodzone", "h": "Nic się nie przechyla, paleta cała, ładunek nie wystaje poza belkę.", "t": "ok_nok"},
        {"q": "Stosy na posadzce mają bezpieczną wysokość i są stabilne", "h": "Stos palet/drewna nie chwieje się, nie przechyla.", "t": "ok_nok"},
        {"q": "Odstęp od lamp, tryskaczy i urządzeń ppoż. jest zachowany", "h": "Materiały nie dotykają opraw oświetleniowych i nie zasłaniają gaśnic, hydrantów, znaków.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "BHP-REG", "title": "Kontrola regałów i miejsc składowania", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR przy regale lub polu składowania: sprawdzić stan regału, stabilność ładunków i odstępy od urządzeń ppoż.",
        "ppe": ["Obuwie ochronne", "Kask (jeśli wymagany w magazynie)", "Kamizelka odblaskowa"],
        "hazards": [{"text": "Zawalenie regału lub stosu, spadające ładunki", "severity": "high"}, {"text": "Ruch wózków w alejkach", "severity": "medium"}],
        "warnings": ["Nie wchodź pod podnoszony ładunek i do alejki, w której pracuje wózek.", "Mocno uszkodzony regał: wstrzymaj odkładanie na nim i powiadom przełożonego."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod przy regale", "description": "Kod QR jest na słupie regału lub tabliczce pola składowania."},
          {"id": "s2", "title": "Konstrukcja regału", "description": "Obejrzyj słupy i belki od dołu: wygięcia, odbicia, pęknięcia, brak zabezpieczeń belek. Sprawdź tabliczkę obciążenia."},
          {"id": "s3", "title": "Ładunki", "description": "Ładunki stabilne, nie wystają, palety nieuszkodzone. Stosy na posadzce nie chwieją się."},
          {"id": "s4", "title": "Odstępy ppoż.", "description": "Materiały nie dotykają lamp i nie zasłaniają gaśnic, hydrantów, znaków ani wyjść."},
          {"id": "s5", "title": "Wynik", "description": "Drobne uszkodzenia, brak tabliczki, niestabilny pojedynczy ładunek → NOK + zdjęcie. Mocno wygięty słup, ryzyko zawalenia → Zagrożenie krytyczne + oznakowanie/odgrodzenie i telefon do przełożonego."}
        ]
      }
    },
    {
      "key": "LPG", "name": "Butle gazowe i ładowanie wózków", "seconds": 90,
      "items": [
        {"q": "Butle są przechowywane w wyznaczonym miejscu, zabezpieczone przed przewróceniem", "h": "Klatka/stojak, łańcuch lub obejma. Pełne i puste oddzielnie, jeśli tak ustalono.", "t": "ok_nok"},
        {"q": "Brak zapachu gazu i widocznych uszkodzeń butli i zaworów", "h": "Zapach gazu = Zagrożenie krytyczne: odejdź, nie używaj telefonu przy źródle, powiadom przełożonego.", "t": "ok_nok"},
        {"q": "Miejsce ładowania akumulatorów jest wentylowane i oznakowane", "h": "Znak zakazu palenia i otwartego ognia, wentylacja działa/okna nie zastawione.", "t": "ok_nok"},
        {"q": "Przewody i ładowarki bez uszkodzeń", "h": "Brak przetarć izolacji, ładowarki nie stoją w pyle/wodzie.", "t": "ok_nok"},
        {"q": "W pobliżu jest gaśnica i nie ma materiałów palnych", "h": "Trociny, palety, kartony nie leżą przy butlach i ładowarkach.", "t": "ok_nok"}
      ],
      "instruction": {
        "doc": "PPOZ-LPG", "title": "Kontrola miejsca butli gazowych i ładowania wózków", "category": "hse",
        "purpose": "Co zrobić po zeskanowaniu kodu QR w miejscu składowania butli (np. LPG do wózków) lub ładowania akumulatorów: sprawdzić zabezpieczenie, szczelność i otoczenie.",
        "ppe": ["Obuwie ochronne", "Rękawice ochronne", "Okulary ochronne (przy akumulatorach)"],
        "hazards": [{"text": "Wybuch lub pożar gazu", "severity": "high"}, {"text": "Wodór z ładowanych akumulatorów, elektrolit (żrący)", "severity": "high"}],
        "warnings": ["Nie przenoś ani nie wymieniaj butli w ramach obchodu.", "Zapach gazu: odejdź, nie włączaj i nie wyłączaj urządzeń elektrycznych przy źródle, powiadom przełożonego, w razie potrzeby 112."],
        "steps": [
          {"id": "s1", "title": "Zeskanuj kod przy magazynku butli lub ładowni", "description": "Kod QR jest przy wejściu do miejsca, nie na samej butli."},
          {"id": "s2", "title": "Butle", "description": "Butle w klatce/stojaku, zabezpieczone przed przewróceniem, zawory całe. Sprawdź zapachem, czy nie ulatnia się gaz."},
          {"id": "s3", "title": "Ładowanie akumulatorów", "description": "Miejsce wentylowane, oznakowane zakazem palenia, przewody i ładowarki całe, brak wycieku elektrolitu."},
          {"id": "s4", "title": "Otoczenie", "description": "Gaśnica w pobliżu, brak materiałów palnych (trociny, palety, kartony) przy butlach i ładowarkach."},
          {"id": "s5", "title": "Wynik", "description": "Butla niezabezpieczona, materiały palne w pobliżu, uszkodzony przewód → NOK + zdjęcie. Zapach gazu, wyciek, iskrzenie → Zagrożenie krytyczne."}
        ]
      }
    }
  ]
}
$json$::jsonb
$pack$;

-- ---------------------------------------------------------------------------
-- Installs the pack into an organization. Idempotent (marker: instruction OB-BHP-00).
-- ---------------------------------------------------------------------------
create or replace function public.install_hse_fire_pack(p_org uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pack jsonb := app.hse_fire_pack();
  k jsonb; it jsonb; ins jsonb; n int;
  v_wt uuid; v_tpl uuid; v_ins uuid; v_rev uuid; v_walk_tpl uuid;
  v_kinds int := 0;
begin
  if auth.uid() is null
     or not (app.has_perm(p_org, 'checklists.manage') and app.has_perm(p_org, 'instructions.edit') and app.has_perm(p_org, 'walks.manage')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.instructions where org_id = p_org and doc_number = pack->'walk_instruction'->>'doc') then
    return jsonb_build_object('installed', false,
      'walk_template_id', (select id from public.walk_templates where org_id = p_org and name = pack->'walk_template'->>'name' order by created_at limit 1));
  end if;

  -- instructions (prepared by Claude → ai_generated, waiting in review for a human approver)
  create temp table if not exists _pack_ins (doc text primary key, id uuid) on commit drop;
  for ins in select pack->'walk_instruction' union all select x->'instruction' from jsonb_array_elements(pack->'kinds') x loop
    insert into public.instructions(org_id, doc_number, title, category, status, responsible_user_id, created_by)
    values (p_org, ins->>'doc', ins->>'title', (ins->>'category')::public.instruction_category, 'in_review', auth.uid(), null)
    returning id into v_ins;
    insert into public.instruction_revisions(org_id, instruction_id, revision_no, content, change_note, ai_generated, ai_provider, created_by)
    values (p_org, v_ins, 1, jsonb_build_object(
              'purpose', ins->>'purpose', 'ppe', ins->'ppe', 'hazards', ins->'hazards',
              'warnings', (ins->'warnings') || '["Szablon przygotowany przez Claude na podstawie ogólnych przepisów BHP i ppoż. Przed zatwierdzeniem dostosuj do oceny ryzyka zawodowego i instrukcji bezpieczeństwa pożarowego zakładu."]'::jsonb,
              'steps', (select coalesce(jsonb_agg(s || jsonb_build_object('media', '[]'::jsonb)), '[]'::jsonb) from jsonb_array_elements(ins->'steps') s),
              'videos', '[]'::jsonb),
            'Pakiet startowy BHP i ppoż (Claude)', true, 'Claude – pakiet startowy', null)
    returning id into v_rev;
    update public.instruction_revisions set status = 'in_review', submitted_at = now() where id = v_rev;
    insert into _pack_ins values (ins->>'doc', v_ins) on conflict (doc) do update set id = excluded.id;
  end loop;

  -- one checklist per point type
  for k in select x from jsonb_array_elements(pack->'kinds') x loop
    insert into public.checklist_templates(org_id, name, description, standards, ai_generated, code_prefix, default_instruction_id, default_point_seconds)
    values (p_org, k->>'name', 'Pakiet startowy „Obchód BHP i ppoż”. Dostosuj pytania do zakładu.', '{"BHP","PPOŻ"}', true,
            k->>'key', (select id from _pack_ins where doc = k->'instruction'->>'doc'), (k->>'seconds')::int)
    returning id into v_tpl;
    n := 0;
    for it in select x from jsonb_array_elements(k->'items') x loop
      n := n + 1;
      insert into public.checklist_items(org_id, template_id, position, question, help_text, item_type, required, photo_on_fail)
      values (p_org, v_tpl, n, it->>'q', it->>'h', (it->>'t')::public.checklist_item_type, true, (it->>'t') = 'ok_nok');
    end loop;
    v_kinds := v_kinds + 1;
  end loop;

  -- walk type + (empty) walk template
  insert into public.walk_types(org_id, code, name, color)
  values (p_org, pack->'walk_type'->>'code', pack->'walk_type'->>'name', pack->'walk_type'->>'color')
  on conflict (org_id, code) do nothing;
  select id into v_wt from public.walk_types where org_id = p_org and code = pack->'walk_type'->>'code';
  insert into public.walk_templates(org_id, walk_type_id, name, description, enforce_order, created_by)
  values (p_org, v_wt, pack->'walk_template'->>'name', pack->'walk_template'->>'description', false, auth.uid())
  returning id into v_walk_tpl;

  perform app.audit_event(p_org, 'hse_fire_pack_installed', 'organizations', p_org, jsonb_build_object('kinds', v_kinds));
  return jsonb_build_object('installed', true, 'kinds', v_kinds, 'walk_template_id', v_walk_tpl);
end $$;

-- ---------------------------------------------------------------------------
-- A super administrator (of any organization) or platform admin creates a real organization.
-- ---------------------------------------------------------------------------
create or replace function public.create_organization(p_name text, p_install_pack boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_slug text; v_name text := trim(coalesce(p_name, ''));
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if not (exists (select 1 from public.profiles where id = auth.uid() and is_platform_admin)
          or exists (select 1 from public.memberships where user_id = auth.uid() and active and role = 'super_admin')) then
    raise exception 'only a super administrator can create an organization' using errcode = '42501';
  end if;
  if length(v_name) < 2 or length(v_name) > 200 then raise exception 'invalid name' using errcode = '22023'; end if;
  v_slug := trim(both '-' from regexp_replace(translate(lower(v_name), 'ąćęłńóśźżäöüß', 'acelnoszzaous'), '[^a-z0-9]+', '-', 'g'));
  v_slug := left(case when length(v_slug) < 2 then 'firma' else v_slug end, 50) || '-' || substr(md5(gen_random_uuid()::text), 1, 6);
  insert into public.organizations(name, slug, is_demo) values (v_name, v_slug, false) returning id into v_org;
  insert into public.memberships(org_id, user_id, role) values (v_org, auth.uid(), 'super_admin');
  perform app.audit_event(v_org, 'organization_created', 'organizations', v_org, jsonb_build_object('name', v_name));
  if p_install_pack then perform public.install_hse_fire_pack(v_org); end if;
  return v_org;
end $$;

-- ---------------------------------------------------------------------------
-- Quick add: one control point per name, all of one type. Returns the new control point ids in order.
-- ---------------------------------------------------------------------------
create or replace function public.quick_add_control_points(p_org uuid, p_template uuid, p_names text[],
                                                           p_location text default null, p_walk_template uuid default null)
returns uuid[] language plpgsql security definer set search_path = '' as $$
declare
  t public.checklist_templates; v_loc uuid; v_name text; v_prefix text; v_no int; v_id uuid; v_ids uuid[] := '{}';
  v_pos int; v_loc_name text := nullif(trim(coalesce(p_location, '')), '');
begin
  if auth.uid() is null or not app.has_perm(p_org, 'control_points.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into t from public.checklist_templates where id = p_template and org_id = p_org;
  if not found then raise exception 'checklist not found' using errcode = '22023'; end if;
  if p_names is null or cardinality(p_names) = 0 or cardinality(p_names) > 100 then
    raise exception 'between 1 and 100 points' using errcode = '22023';
  end if;
  if p_walk_template is not null then
    if not app.has_perm(p_org, 'walks.manage') then raise exception 'not allowed' using errcode = '42501'; end if;
    perform 1 from public.walk_templates where id = p_walk_template and org_id = p_org;
    if not found then raise exception 'walk template not found' using errcode = '22023'; end if;
  end if;

  if v_loc_name is not null then
    select id into v_loc from public.locations where org_id = p_org and lower(name) = lower(v_loc_name) order by created_at limit 1;
    if v_loc is null then
      if not app.has_perm(p_org, 'structure.manage') then raise exception 'not allowed to create locations' using errcode = '42501'; end if;
      insert into public.locations(org_id, code, name, kind)
      values (p_org, 'L-' || lpad((select count(*) + 1 from public.locations where org_id = p_org)::text, 3, '0') || '-' || substr(md5(gen_random_uuid()::text), 1, 4),
              left(v_loc_name, 200), 'area')
      returning id into v_loc;
    end if;
  end if;

  v_prefix := coalesce(t.code_prefix, 'PK');
  select coalesce(max((substring(code from '^' || v_prefix || '-([0-9]+)$'))::int), 0) into v_no
    from public.control_points where org_id = p_org and code ~ ('^' || v_prefix || '-[0-9]+$');
  select coalesce(max(position), 0) into v_pos from public.walk_template_points where template_id = p_walk_template;

  foreach v_name in array p_names loop
    v_name := left(trim(v_name), 200);
    continue when length(v_name) < 2;
    v_no := v_no + 1;
    insert into public.control_points(org_id, code, name, description, location_id, checklist_template_id, instruction_id,
                                      expected_duration_seconds, require_photo_on_nok, require_comment_on_nok, created_by)
    values (p_org, v_prefix || '-' || lpad(v_no::text, 2, '0'), v_name, t.name, v_loc, t.id, t.default_instruction_id,
            coalesce(t.default_point_seconds, 120), true, true, auth.uid())
    returning id into v_id;
    v_ids := v_ids || v_id;
    if p_walk_template is not null then
      v_pos := v_pos + 1;
      insert into public.walk_template_points(org_id, template_id, control_point_id, position, required)
      values (p_org, p_walk_template, v_id, v_pos, true);
    end if;
  end loop;
  if cardinality(v_ids) = 0 then raise exception 'no valid names' using errcode = '22023'; end if;
  if p_walk_template is not null then
    update public.walks set points_total = (select count(*) from public.walk_template_points where template_id = p_walk_template)
     where walk_template_id = p_walk_template and status = 'planned';
  end if;
  return v_ids;
end $$;

revoke all on function public.install_hse_fire_pack(uuid) from public, anon;
revoke all on function public.create_organization(text, boolean) from public, anon;
revoke all on function public.quick_add_control_points(uuid, uuid, text[], text, uuid) from public, anon;
grant execute on function public.install_hse_fire_pack(uuid) to authenticated;
grant execute on function public.create_organization(text, boolean) to authenticated;
grant execute on function public.quick_add_control_points(uuid, uuid, text[], text, uuid) to authenticated;

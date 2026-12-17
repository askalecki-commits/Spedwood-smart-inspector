-- SPEDWOOD SMART INSPECTOR – migration 0.5.3: forklift operator daily check (prevention)
-- * app.forklift_pack(): point type WOZ "Wózek widłowy" (checklist with hints), instruction BHP-WOZ for operators,
--   walk type + walk template "Codzienna obsługa wózka widłowego".
-- * public.install_forklift_pack(p_org): same rules as install_hse_fire_pack (AI-prepared, in_review, no human author,
--   four-eyes approval by a person). Idempotent (marker: instruction BHP-WOZ).
-- * create_organization() installs it together with the BHP/ppoż pack.
-- * Real (non-demo) organizations that already have the BHP/ppoż pack get it now.
--
-- Basis: general OHS rules, UDT rules for industrial trucks (operator with UDT qualification checks the truck
-- before work) and typical manufacturer daily-check lists. It is a STARTING POINT: the plant's OHS specialist
-- must adapt it to the truck manufacturer's manual and the plant's risk assessment before approving.

create or replace function app.forklift_pack() returns jsonb
language sql immutable set search_path = '' as $pack$
select $json$
{
  "walk_type": {"code": "forklift_daily", "name": "Obsługa codzienna wózka", "color": "#E67700"},
  "walk_template": {"name": "Codzienna obsługa wózka widłowego", "description": "Kontrola wózka widłowego przez operatora przed rozpoczęciem pracy (każda zmiana). Instrukcja BHP-WOZ. Wózki dodaj w: Punkty kontrolne → Szybkie dodawanie punktów → typ WOZ."},
  "kind": {
    "key": "WOZ", "name": "Wózek widłowy – obsługa codzienna", "seconds": 600,
    "items": [
      {"q": "Wózek ma ważne badanie UDT", "h": "Naklejka / zapis UDT na wózku lub w dokumentacji – data następnego badania nie minęła. Brak ważnego badania = wózek NIE może pracować."},
      {"q": "Ogumienie bez uszkodzeń", "h": "Brak przecięć, pęknięć, odspojeń i wbitych elementów (gwoździe, drzazgi, metal). Bieżnik nie starty do linii zużycia / znaku na oponie. Opony pompowane: wyraźnie niedopompowana = NOK."},
      {"q": "Koła i nakrętki kół w porządku", "h": "Obejrzyj felgi (pęknięcia, wgniecenia) i nakrętki – żadnej brakującej ani luźnej."},
      {"q": "Widły i karetka bez uszkodzeń", "h": "Brak pęknięć (szczególnie w kolanie wideł), wygięć, nadmiernego starcia końcówek. Obie widły na tej samej wysokości, blokady wideł zatrzaśnięte."},
      {"q": "Maszt i łańcuchy w porządku", "h": "Łańcuchy bez pękniętych lub wydłużonych ogniw, naciągnięte równo po obu stronach. Maszt bez pęknięć i luzów, prowadnice nieuszkodzone."},
      {"q": "Brak wycieków", "h": "Sprawdź podłogę w miejscu postoju (plamy) i przewody hydrauliczne na maszcie: brak wycieku oleju, paliwa, płynu chłodzącego, elektrolitu."},
      {"q": "Źródło zasilania sprawne i zabezpieczone", "h": "Elektryczny: akumulator naładowany, klapa zamknięta, wtyczka i przewody całe. LPG: butla zapięta w uchwycie, przewód cały, brak zapachu gazu. Spalinowy: paliwo i olej na właściwym poziomie."},
      {"q": "Osłona dachowa i oparcie ładunku całe", "h": "Dach kabiny i kratka (oparcie ładunku) bez pęknięć, wygięć i luźnych śrub."},
      {"q": "Pas bezpieczeństwa / system zatrzymania operatora działa", "h": "Pas wysuwa się, zapina i blokuje przy szarpnięciu. Drzwiczki / pałąki (jeśli są) zamykają się."},
      {"q": "Fotel, stopień i uchwyt do wsiadania w porządku", "h": "Fotel zablokowany w ustawionej pozycji, stopień czysty (bez oleju, błota), uchwyt mocno trzyma."},
      {"q": "Tabliczka znamionowa i wykres udźwigu czytelne", "h": "Na wózku jest czytelna tabliczka z udźwigiem. Bez niej operator nie wie, jaki ciężar może podnieść."},
      {"q": "Sygnał dźwiękowy działa", "h": "Naciśnij klakson – wyraźny dźwięk."},
      {"q": "Oświetlenie i sygnalizacja ostrzegawcza działają", "h": "Światła jazdy, światło ostrzegawcze (kogut), światło „niebieski punkt” / linie ostrzegawcze i alarm cofania – jeśli wózek je ma."},
      {"q": "Lusterka i szyby całe i czyste", "h": "Lusterka nie pęknięte i ustawione, szyby (jeśli są) bez pęknięć ograniczających widoczność."},
      {"q": "Hamulec roboczy działa", "h": "Na wolnej drodze, bez ładunku, powoli: wózek zatrzymuje się pewnie, nie ściąga na bok, pedał nie „wpada” do podłogi."},
      {"q": "Hamulec postojowy działa", "h": "Zaciągnięty hamulec utrzymuje wózek w miejscu (na lekkiej pochylni, jeśli jest w zakładzie)."},
      {"q": "Układ kierowniczy działa płynnie", "h": "Skręć w obie strony do oporu: bez nadmiernego luzu, szarpania i nietypowych odgłosów."},
      {"q": "Hydraulika działa płynnie", "h": "Bez ładunku: podnieś widły na ok. 1 m i opuść, pochyl maszt do przodu i do tyłu, przesuw boczny (jeśli jest). Ruchy płynne, bez szarpnięć i samoczynnego opadania."},
      {"q": "Wyłącznik awaryjny działa", "h": "Wciśnij wyłącznik awaryjny (czerwony grzyb / odłącznik) – wózek się wyłącza. Odblokuj po sprawdzeniu."},
      {"q": "Brak kontrolek awarii i nietypowych odgłosów", "h": "Po uruchomieniu na wyświetlaczu nie świeci się kontrolka błędu. Brak stuków, pisków, dymu, zapachu spalenizny."}
    ],
    "instruction": {
      "doc": "BHP-WOZ", "title": "Codzienna obsługa wózka widłowego – kontrola przed pracą", "category": "hse",
      "purpose": "Instrukcja prewencyjna dla operatora wózka widłowego: co sprawdzić przed rozpoczęciem każdej zmiany (stan wózka, ogumienie, widły, hydraulika, hamulce, zabezpieczenia), jak zapisać wynik w aplikacji i kiedy wózek nie może wyjechać do pracy.",
      "ppe": ["Obuwie ochronne z podnoskiem", "Kamizelka odblaskowa", "Rękawice ochronne (oględziny, zmiana butli LPG)", "Okulary ochronne (akumulator, elektrolit)"],
      "hazards": [
        {"text": "Wyjazd niesprawnym wózkiem: brak hamowania, utrata kontroli, przewrócenie wózka", "severity": "high"},
        {"text": "Upadek ładunku lub wideł przy pęknięciu wideł, łańcucha lub przewodu hydraulicznego", "severity": "high"},
        {"text": "Potrącenie pieszego przy niesprawnym sygnale dźwiękowym, światłach lub lusterkach", "severity": "high"},
        {"text": "Pożar lub wybuch: wyciek LPG, wodór z ładowanego akumulatora", "severity": "high"},
        {"text": "Przygniecenie dłoni przy maszcie i łańcuchach", "severity": "medium"},
        {"text": "Poślizg na plamie oleju, upadek przy wsiadaniu", "severity": "low"}
      ],
      "warnings": [
        "Wózek obsługuje tylko osoba z zaświadczeniem kwalifikacyjnym UDT i pisemnym upoważnieniem pracodawcy do tego wózka.",
        "Kontrolę wykonuje się przed rozpoczęciem pracy na każdej zmianie – także gdy wózek jeździł na poprzedniej zmianie.",
        "Niesprawnym wózkiem NIE wolno jeździć. Nie naprawiaj go samodzielnie – naprawy robi uprawniony serwis / konserwator.",
        "Przy oględzinach masztu i łańcuchów widły muszą być opuszczone na ziemię, wózek wyłączony, kluczyk wyjęty. Nigdy nie wkładaj rąk w maszt przy pracującej hydraulice.",
        "Zapach gazu przy wózku LPG: nie uruchamiaj wózka, zamknij zawór butli, odsuń osoby, powiadom przełożonego."
      ],
      "steps": [
        {"id": "s1", "title": "Przygotuj wózek do kontroli", "description": "Wózek stoi na równym, utwardzonym miejscu, poza drogą transportową. Widły opuszczone na podłogę, hamulec postojowy zaciągnięty, wózek wyłączony, kluczyk wyjęty. Załóż kamizelkę i obuwie ochronne."},
        {"id": "s2", "title": "Zeskanuj kod QR na wózku", "description": "W aplikacji wybierz obchód „Codzienna obsługa wózka widłowego”, naciśnij „Skanuj kod QR punktu” i zeskanuj naklejkę na wózku. Sprawdź, czy na ekranie jest numer TWOJEGO wózka (np. WOZ-01). Pod każdym pytaniem masz krótką podpowiedź, jak to sprawdzić.", "warning": "Brak lub zniszczona naklejka z kodem – zgłoś to w komentarzu, wózek kontrolujesz normalnie."},
        {"id": "s3", "title": "Obejdź wózek dookoła (wózek wyłączony)", "description": "Dokumenty: ważne badanie UDT, czytelna tabliczka udźwigu. Ogumienie i koła: przecięcia, wbite elementy, starty bieżnik, nakrętki. Widły: pęknięcia (szczególnie w zgięciu), wygięcia, blokady wideł. Maszt i łańcuchy: pęknięte ogniwa, nierówny naciąg. Pod wózkiem i na przewodach: wycieki. Dach i kratka oparcia ładunku: pęknięcia.", "good_example": {"text": "Opona z równym bieżnikiem, bez przecięć; podłoga pod wózkiem sucha"}, "bad_example": {"text": "Opona z wbitym gwoździem lub odklejającym się kawałkiem gumy; plama oleju pod masztem"}},
        {"id": "s4", "title": "Sprawdź zasilanie", "description": "Elektryczny: poziom naładowania akumulatora, klapa zamknięta, wtyczka i przewody całe; nie ładuj i nie rozłączaj akumulatora pod obciążeniem. LPG: butla zapięta w uchwycie, przewód cały, zawór szczelny – brak zapachu gazu. Spalinowy: poziom paliwa i oleju.", "warning": "Wymiana butli LPG i ładowanie akumulatora tylko w wyznaczonym miejscu, bez otwartego ognia."},
        {"id": "s5", "title": "Wsiądź i sprawdź stanowisko", "description": "Stopień i uchwyt czyste. Ustaw i zablokuj fotel, ustaw lusterka. Zapnij pas – sprawdź, czy blokuje się przy szarpnięciu. Szyby i lusterka całe."},
        {"id": "s6", "title": "Uruchom wózek i sprawdź działanie (bez ładunku)", "description": "Po włączeniu: brak kontrolek błędów. Sprawdź klakson, światła, światło ostrzegawcze i alarm cofania. Na wolnym odcinku, powoli: hamulec roboczy, hamulec postojowy, układ kierowniczy w obie strony. Hydraulika: podnieś widły na ok. 1 m i opuść, pochyl maszt w przód i w tył, przesuw boczny. Na koniec wciśnij wyłącznik awaryjny – wózek ma się wyłączyć.", "warning": "Test hamulców i hydrauliki rób bez ładunku, z dala od ludzi i regałów."},
        {"id": "s7", "title": "Zapisz wynik w aplikacji", "description": "Odpowiedz na każde pytanie OK / NOK. Przy NOK zrób zdjęcie i krótko opisz, np. „przecięta lewa przednia opona”. Wynik punktu: OK – wózek sprawny. „Wymaga naprawy” – drobna usterka, która nie wpływa na bezpieczeństwo (np. brudne lusterko, odklejona naklejka). „Zagrożenie krytyczne” – usterka hamulców, kierownicy, hydrauliki, wideł, łańcuchów, pasa, wyciek lub zapach gazu, brak ważnego badania UDT. Naciśnij „Zapisz wynik”, a potem „Zakończ obchód”.", "good_example": {"text": "„Zagrożenie krytyczne – hamulec postojowy nie trzyma, wózek odstawiony, kluczyk u mistrza” + zdjęcie"}, "bad_example": {"text": "„Hamulec słaby, ale jeżdżę ostrożnie” i dalsza praca"}},
        {"id": "s8", "title": "Wózek niesprawny = wózek stoi", "description": "Przy usterce wpływającej na bezpieczeństwo: nie wyjeżdżaj, odstaw wózek w bezpiecznym miejscu (widły na ziemi, hamulec postojowy), zawieś na kierownicy kartkę „NIE UŻYWAĆ – USTERKA”, kluczyk oddaj przełożonemu i powiedz mu o usterce. Zgłoszenie pojawi się w zakładce „Niezgodności”. Wózek wraca do pracy dopiero po naprawie i ponownej kontroli.", "warning": "Jazda niesprawnym wózkiem to jedna z głównych przyczyn ciężkich wypadków przy transporcie wewnętrznym."},
        {"id": "s9", "title": "Bezpieczna praca w ciągu zmiany", "description": "Nie przekraczaj udźwigu z tabliczki. Jedź z widłami nisko (ok. 15–20 cm nad podłogą), maszt pochylony do tyłu. Z ładunkiem zasłaniającym widok jedź tyłem. Zwalniaj na skrzyżowaniach, przy bramach i pieszych, używaj klaksonu. Nie przewoź ludzi i nie podnoś ich na widłach. Po pracy: widły na ziemi, hamulec postojowy, kluczyk wyjęty, wózek elektryczny na ładowanie. Usterkę, która pojawi się w trakcie zmiany, zgłoś od razu – nie czekaj do następnej kontroli."}
      ]
    }
  }
}
$json$::jsonb
$pack$;

-- Internal installer (no permission check). Responsible person = p_owner. Idempotent.
create or replace function app.install_forklift_pack(p_org uuid, p_owner uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pack jsonb := app.forklift_pack();
  k jsonb := pack->'kind'; ins jsonb := pack->'kind'->'instruction'; it jsonb; n int := 0;
  v_ins uuid; v_rev uuid; v_tpl uuid; v_wt uuid; v_walk_tpl uuid;
begin
  if exists (select 1 from public.instructions where org_id = p_org and doc_number = ins->>'doc') then
    return jsonb_build_object('installed', false,
      'walk_template_id', (select id from public.walk_templates where org_id = p_org and name = pack->'walk_template'->>'name' order by created_at limit 1));
  end if;

  insert into public.instructions(org_id, doc_number, title, category, status, responsible_user_id, created_by)
  values (p_org, ins->>'doc', ins->>'title', (ins->>'category')::public.instruction_category, 'in_review', p_owner, null)
  returning id into v_ins;
  insert into public.instruction_revisions(org_id, instruction_id, revision_no, content, change_note, ai_generated, ai_provider, created_by)
  values (p_org, v_ins, 1, jsonb_build_object(
            'purpose', ins->>'purpose', 'ppe', ins->'ppe', 'hazards', ins->'hazards',
            'warnings', (ins->'warnings') || '["Szablon przygotowany przez Claude na podstawie ogólnych przepisów BHP, zasad dozoru technicznego UDT i typowych list kontrolnych producentów. Przed zatwierdzeniem porównaj z instrukcją producenta Twoich wózków i oceną ryzyka zawodowego."]'::jsonb,
            'steps', (select coalesce(jsonb_agg(s || jsonb_build_object('media', '[]'::jsonb)), '[]'::jsonb) from jsonb_array_elements(ins->'steps') s),
            'videos', '[]'::jsonb),
          'Pakiet: codzienna obsługa wózka widłowego (Claude)', true, 'Claude – pakiet startowy', null)
  returning id into v_rev;
  update public.instruction_revisions set status = 'in_review', submitted_at = now() where id = v_rev;

  insert into public.checklist_templates(org_id, name, description, standards, ai_generated, code_prefix, default_instruction_id, default_point_seconds)
  values (p_org, k->>'name', 'Kontrola codzienna wózka przez operatora przed pracą. Dostosuj pytania do instrukcji producenta.',
          '{"BHP","UDT"}', true, k->>'key', v_ins, (k->>'seconds')::int)
  returning id into v_tpl;
  for it in select x from jsonb_array_elements(k->'items') x loop
    n := n + 1;
    insert into public.checklist_items(org_id, template_id, position, question, help_text, item_type, required, photo_on_fail)
    values (p_org, v_tpl, n, it->>'q', it->>'h', 'ok_nok', true, true);
  end loop;

  insert into public.walk_types(org_id, code, name, color)
  values (p_org, pack->'walk_type'->>'code', pack->'walk_type'->>'name', pack->'walk_type'->>'color')
  on conflict (org_id, code) do nothing;
  select id into v_wt from public.walk_types where org_id = p_org and code = pack->'walk_type'->>'code';
  insert into public.walk_templates(org_id, walk_type_id, name, description, enforce_order, created_by)
  values (p_org, v_wt, pack->'walk_template'->>'name', pack->'walk_template'->>'description', false, p_owner)
  returning id into v_walk_tpl;

  perform app.audit_event(p_org, 'forklift_pack_installed', 'organizations', p_org, jsonb_build_object('items', n));
  return jsonb_build_object('installed', true, 'items', n, 'walk_template_id', v_walk_tpl);
end $$;

create or replace function public.install_forklift_pack(p_org uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null
     or not (app.has_perm(p_org, 'checklists.manage') and app.has_perm(p_org, 'instructions.edit') and app.has_perm(p_org, 'walks.manage')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return app.install_forklift_pack(p_org, auth.uid());
end $$;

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
  if p_install_pack then
    perform public.install_hse_fire_pack(v_org);
    perform public.install_forklift_pack(v_org);
  end if;
  return v_org;
end $$;

revoke all on function app.install_forklift_pack(uuid, uuid) from public, anon, authenticated;
revoke all on function public.install_forklift_pack(uuid) from public, anon;
grant execute on function public.install_forklift_pack(uuid) to authenticated;

-- Real organizations that already use the BHP/ppoż pack get the forklift pack now.
do $$
declare o record;
begin
  for o in select i.org_id,
                  (select m.user_id from public.memberships m where m.org_id = i.org_id and m.active and m.role = 'super_admin'
                   order by m.created_at limit 1) as owner
           from public.instructions i join public.organizations g on g.id = i.org_id
           where i.doc_number = 'OB-BHP-00' and not g.is_demo
  loop
    perform app.install_forklift_pack(o.org_id, o.owner);
  end loop;
end $$;

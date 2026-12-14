-- =====================================================================================
-- SPEDWOOD Smart Inspector – DEMO DATA (section 22 of the specification)
--
-- !!! DANE DEMONSTRACYJNE !!!
-- All records below are marked is_demo = true and prefixed "[DEMO]" where visible.
-- They illustrate a wood-processing plant (pallets, pallet collars, crates, pellet line)
-- and MUST be adapted to the real conditions of the plant (risk assessment, machine
-- documentation, legal requirements) before productive use.
--
-- No user accounts or passwords are created here. Demo users are created by
-- scripts/create-demo-users.mjs using DEMO_PASSWORD from the environment.
-- =====================================================================================

do $$
declare
  o uuid := '5e0d0000-0000-4000-8000-000000000001';
  dep record;
  v_dep uuid; v_loc uuid; v_tpl uuid; v_asset uuid; v_cp uuid; v_wt uuid; v_wtpl uuid; v_ins uuid;
  i int;
  cp_def record;
  t_def record;
begin
  insert into public.organizations(id, name, slug, is_demo) values (o, 'SPEDWOOD [DEMO]', 'spedwood-demo', true)
  on conflict (id) do nothing;

  -- --------------------------------------------------------------- departments + locations
  for dep in select * from (values
    ('NAD','Produkcja nadstawek paletowych','hall'),
    ('PAL','Produkcja palet','hall'),
    ('SKR','Produkcja skrzyń i platform','hall'),
    ('PEL','Linia produkcji pelletu','hall'),
    ('ROZ','Rozcięcie drewna','hall'),
    ('MSU','Magazyn surowca','warehouse'),
    ('MWG','Magazyn wyrobów gotowych','warehouse'),
    ('UR','Utrzymanie ruchu','area'),
    ('KJ','Kontrola jakości','area'),
    ('BHP','BHP','office'),
    ('ADM','Administracja','office'),
    ('PLZ','Plac zewnętrzny','outdoor')) d(code, name, kind)
  loop
    insert into public.departments(org_id, code, name, is_demo) values (o, dep.code, dep.name, true)
      on conflict (org_id, code) do nothing;
    select id into v_dep from public.departments where org_id = o and code = dep.code;
    insert into public.locations(org_id, code, name, kind, department_id, is_demo, description)
      values (o, 'L-' || dep.code, dep.name, dep.kind::public.location_kind, v_dep, true, '[DEMO] Lokalizacja przykładowa')
      on conflict (org_id, code) do nothing;
  end loop;

  -- --------------------------------------------------------------- shifts
  insert into public.shifts(org_id, name, start_time, end_time, days_of_week) values
    (o, 'Zmiana I', '06:00', '14:00', '{1,2,3,4,5}'),
    (o, 'Zmiana II', '14:00', '22:00', '{1,2,3,4,5}'),
    (o, 'Zmiana III', '22:00', '06:00', '{1,2,3,4,5}')
  on conflict (org_id, name) do nothing;

  -- --------------------------------------------------------------- assets (machines)
  insert into public.assets(org_id, inventory_no, name, asset_type, manufacturer, model, location_id, department_id, is_demo, notes)
  select o, a.inv, a.name, a.typ, 'DEMO', a.model,
         (select id from public.locations where org_id = o and code = 'L-' || a.dep),
         (select id from public.departments where org_id = o and code = a.dep), true,
         '[DEMO] Dane przykładowe – uzupełnij producenta, model, numer seryjny i dokumentację.'
  from (values
    ('M-ROZ-01','Piła taśmowa do kłód','machine','PT-1100','ROZ'),
    ('M-ROZ-02','Wielopiła','machine','WP-300','ROZ'),
    ('M-ROZ-03','Suszarnia komorowa','machine','SK-60','ROZ'),
    ('M-PAL-01','Linia gwoździująca palet','machine','LGP-2','PAL'),
    ('M-PAL-02','Stół montażowy palet z gwoździarkami','machine','SM-4','PAL'),
    ('M-NAD-01','Linia montażu nadstawek z zawiasami','machine','LN-800','NAD'),
    ('M-SKR-01','Piła formatowa','machine','PF-3200','SKR'),
    ('M-PEL-01','Rębak','machine','RB-500','PEL'),
    ('M-PEL-02','Suszarnia trocin','machine','ST-2','PEL'),
    ('M-PEL-03','Granulator (peleciarka)','machine','GR-420','PEL'),
    ('M-PEL-04','Pakowarka worków pelletu','machine','PW-15','PEL'),
    ('M-UR-01','Sprężarka śrubowa','machine','SS-37','UR'),
    ('M-MSU-01','Wózek widłowy czołowy','vehicle','WW-3.0','MSU'),
    ('M-MWG-01','Owijarka palet','machine','OW-2000','MWG')
  ) a(inv, name, typ, model, dep)
  on conflict (org_id, inventory_no) do nothing;

  -- --------------------------------------------------------------- checklist templates
  create temp table if not exists _tpl (code text primary key, id uuid) on commit drop;
  for t_def in select * from (values
    ('MACH','[DEMO] Kontrola maszyny – stan techniczny i osłony', '{"BHP","TPM"}'),
    ('FIRE','[DEMO] Kontrola gaśnicy / hydrantu', '{"BHP","ISO 45001"}'),
    ('EXIT','[DEMO] Wyjście ewakuacyjne i droga ewakuacyjna', '{"BHP","ISO 45001"}'),
    ('5S',  '[DEMO] Audyt 5S stanowiska', '{"5S","Lean"}'),
    ('FORK','[DEMO] Kontrola wózka widłowego przed pracą', '{"BHP","UDT"}'),
    ('COMP','[DEMO] Kontrola sprężarki', '{"TPM"}'),
    ('QPAL','[DEMO] Kontrola jakości palety / nadstawki', '{"ISO 9001","FSC"}'),
    ('DRY', '[DEMO] Kontrola suszarni', '{"TPM","ISO 14001"}'),
    ('ELEC','[DEMO] Rozdzielnia elektryczna', '{"BHP"}'),
    ('AID', '[DEMO] Punkt pierwszej pomocy', '{"BHP"}'),
    ('WASTE','[DEMO] Miejsce składowania odpadów', '{"ISO 14001"}'),
    ('CLOSE','[DEMO] Zamknięcie strefy', '{"BHP"}')
  ) t(code, name, std)
  loop
    insert into public.checklist_templates(org_id, name, standards, is_demo, random_pool_draw)
    values (o, t_def.name, t_def.std::text[], true, case when t_def.code in ('MACH','FIRE','5S') then 1 else 0 end)
    returning id into v_tpl;
    insert into _tpl values (t_def.code, v_tpl);
  end loop;

  insert into public.checklist_items(org_id, template_id, position, question, item_type, required, unit, min_value, max_value, options, in_random_pool, photo_on_fail)
  select o, (select id from _tpl where code = x.tpl), x.pos, x.q, x.typ::public.checklist_item_type, x.req, x.unit, x.mn, x.mx,
         coalesce(x.opts, '[]')::jsonb, x.pool, x.typ in ('ok_nok')
  from (values
    ('MACH',1,'Osłony i zabezpieczenia na miejscu i nieuszkodzone','ok_nok',true,null,null,null,null,false),
    ('MACH',2,'Wyłącznik awaryjny (STOP) działa','ok_nok',true,null,null,null,null,false),
    ('MACH',3,'Brak wycieków oleju / smaru','ok_nok',true,null,null,null,null,false),
    ('MACH',4,'Stan narzędzi skrawających','single_choice',true,null,null,null,'["Dobry","Do wymiany wkrótce","Do wymiany natychmiast"]',false),
    ('MACH',5,'Uwagi','text',false,null,null,null,null,false),
    ('MACH',6,'Czy instrukcja stanowiskowa jest dostępna przy maszynie?','yes_no',true,null,null,null,null,true),
    ('MACH',7,'Czy operator stosuje wymagane ŚOI?','yes_no',true,null,null,null,null,true),
    ('FIRE',1,'Gaśnica na swoim miejscu i dostępna','ok_nok',true,null,null,null,null,false),
    ('FIRE',2,'Plomba i zawleczka nienaruszone','ok_nok',true,null,null,null,null,false),
    ('FIRE',3,'Ciśnienie na manometrze w zielonym polu','ok_nok',true,null,null,null,null,false),
    ('FIRE',4,'Data przeglądu aktualna','yes_no',true,null,null,null,null,false),
    ('FIRE',5,'Oznakowanie widoczne','yes_no',true,null,null,null,null,true),
    ('EXIT',1,'Wyjście drożne, niezastawione','ok_nok',true,null,null,null,null,false),
    ('EXIT',2,'Drzwi otwierają się bez klucza','ok_nok',true,null,null,null,null,false),
    ('EXIT',3,'Oświetlenie awaryjne działa','ok_nok',true,null,null,null,null,false),
    ('5S',1,'Sortowanie – brak zbędnych przedmiotów','rating',true,'pkt',3,5,null,false),
    ('5S',2,'Systematyka – narzędzia na oznaczonych miejscach','rating',true,'pkt',3,5,null,false),
    ('5S',3,'Sprzątanie – brak trocin i odpadów','rating',true,'pkt',3,5,null,false),
    ('5S',4,'Standaryzacja – aktualne oznaczenia','rating',true,'pkt',3,5,null,false),
    ('5S',5,'Samodyscyplina – standard utrzymany','rating',true,'pkt',3,5,null,false),
    ('5S',6,'Zdjęcie stanowiska','photo',false,null,null,null,null,false),
    ('5S',7,'Czy ciągi komunikacyjne są oznakowane?','yes_no',true,null,null,null,null,true),
    ('FORK',1,'Hamulce działają','ok_nok',true,null,null,null,null,false),
    ('FORK',2,'Sygnał dźwiękowy i światła','ok_nok',true,null,null,null,null,false),
    ('FORK',3,'Widły i łańcuchy bez uszkodzeń','ok_nok',true,null,null,null,null,false),
    ('FORK',4,'Poziom naładowania / paliwa','number',true,'%',20,100,null,false),
    ('COMP',1,'Ciśnienie robocze','pressure',true,'bar',6,8,null,false),
    ('COMP',2,'Temperatura sprężarki','temperature',true,'°C',null,95,null,false),
    ('COMP',3,'Spuszczono kondensat','yes_no',true,null,null,null,null,false),
    ('QPAL',1,'Długość','dimension',true,'mm',1195,1205,null,false),
    ('QPAL',2,'Szerokość','dimension',true,'mm',795,805,null,false),
    ('QPAL',3,'Wilgotność drewna','number',true,'%',null,22,null,false),
    ('QPAL',4,'Gwoździe niewystające','ok_nok',true,null,null,null,null,false),
    ('QPAL',5,'Oznakowanie (np. IPPC / FSC) poprawne','ok_nok',true,null,null,null,null,false),
    ('DRY',1,'Temperatura w komorze','temperature',true,'°C',40,90,null,false),
    ('DRY',2,'Brak nagromadzenia pyłu','ok_nok',true,null,null,null,null,false),
    ('DRY',3,'Czujniki iskier sprawne (linia pelletu)','ok_nok',true,null,null,null,null,false),
    ('ELEC',1,'Drzwi rozdzielni zamknięte','ok_nok',true,null,null,null,null,false),
    ('ELEC',2,'Dostęp niezastawiony (min. 1 m)','ok_nok',true,null,null,null,null,false),
    ('ELEC',3,'Brak oznak przegrzania / zapachu spalenizny','ok_nok',true,null,null,null,null,false),
    ('AID',1,'Apteczka kompletna','ok_nok',true,null,null,null,null,false),
    ('AID',2,'Płuczka do oczu ważna','ok_nok',true,null,null,null,null,false),
    ('WASTE',1,'Pojemniki niezapełnione ponad normę','ok_nok',true,null,null,null,null,false),
    ('WASTE',2,'Segregacja odpadów prawidłowa','ok_nok',true,null,null,null,null,false),
    ('CLOSE',1,'Maszyny wyłączone i zabezpieczone','ok_nok',true,null,null,null,null,false),
    ('CLOSE',2,'Okna i bramy zamknięte','ok_nok',true,null,null,null,null,false),
    ('CLOSE',3,'Brak źródeł zapłonu / tlących się trocin','ok_nok',true,null,null,null,null,false)
  ) x(tpl,pos,q,typ,req,unit,mn,mx,opts,pool);
  update public.checklist_items set created_at = now() - interval '1 day' where org_id = o;

  -- --------------------------------------------------------------- 36 control points
  for cp_def in select * from (values
    ('PK-001','Piła taśmowa do kłód','ROZ','MACH','M-ROZ-01',180),
    ('PK-002','Wielopiła','ROZ','MACH','M-ROZ-02',180),
    ('PK-003','Suszarnia komorowa – panel sterowania','ROZ','DRY','M-ROZ-03',120),
    ('PK-004','Gaśnica – hala rozcięcia','ROZ','FIRE',null,45),
    ('PK-005','Linia gwoździująca palet','PAL','MACH','M-PAL-01',180),
    ('PK-006','Stół montażowy palet','PAL','MACH','M-PAL-02',120),
    ('PK-007','Kontrola jakości palet – stanowisko pomiarowe','PAL','QPAL',null,240),
    ('PK-008','Wyjście ewakuacyjne – hala palet','PAL','EXIT',null,45),
    ('PK-009','Linia nadstawek z zawiasami','NAD','MACH','M-NAD-01',180),
    ('PK-010','Audyt 5S – stanowisko nadstawek','NAD','5S',null,240),
    ('PK-011','Gaśnica – hala nadstawek','NAD','FIRE',null,45),
    ('PK-012','Piła formatowa – skrzynie','SKR','MACH','M-SKR-01',180),
    ('PK-013','Audyt 5S – montaż skrzyń i platform','SKR','5S',null,240),
    ('PK-014','Wyjście ewakuacyjne – hala skrzyń','SKR','EXIT',null,45),
    ('PK-015','Rębak','PEL','MACH','M-PEL-01',180),
    ('PK-016','Suszarnia trocin','PEL','DRY','M-PEL-02',180),
    ('PK-017','Granulator (peleciarka)','PEL','MACH','M-PEL-03',180),
    ('PK-018','Pakowarka worków pelletu','PEL','MACH','M-PEL-04',120),
    ('PK-019','Gaśnica – linia pelletu','PEL','FIRE',null,45),
    ('PK-020','Rozdzielnia elektryczna – linia pelletu','PEL','ELEC',null,90),
    ('PK-021','Magazyn surowca – składowanie kłód','MSU','5S',null,180),
    ('PK-022','Wózek widłowy – kontrola przed pracą','MSU','FORK','M-MSU-01',300),
    ('PK-023','Gaśnica – magazyn surowca','MSU','FIRE',null,45),
    ('PK-024','Magazyn wyrobów gotowych – regały i strefy','MWG','5S',null,180),
    ('PK-025','Owijarka palet','MWG','MACH','M-MWG-01',120),
    ('PK-026','Wyjście ewakuacyjne – magazyn wyrobów gotowych','MWG','EXIT',null,45),
    ('PK-027','Sprężarkownia','UR','COMP','M-UR-01',150),
    ('PK-028','Rozdzielnia główna','UR','ELEC',null,90),
    ('PK-029','Warsztat UR – porządek 5S','UR','5S',null,180),
    ('PK-030','Laboratorium KJ – wilgotnościomierz i suwmiarki','KJ','QPAL',null,180),
    ('PK-031','Punkt pierwszej pomocy – hala główna','BHP','AID',null,60),
    ('PK-032','Punkt pierwszej pomocy – biuro','ADM','AID',null,60),
    ('PK-033','Wyjście ewakuacyjne – biuro','ADM','EXIT',null,45),
    ('PK-034','Plac – składowanie odpadów drzewnych','PLZ','WASTE',null,120),
    ('PK-035','Plac – brama wjazdowa i ogrodzenie','PLZ','CLOSE',null,120),
    ('PK-036','Hydrant zewnętrzny','PLZ','FIRE',null,60)
  ) c(code, name, dep, tpl, asset, dur)
  loop
    insert into public.control_points(org_id, code, name, description, location_id, department_id, asset_id, checklist_template_id,
                                      expected_duration_seconds, require_photo_on_nok, require_comment_on_nok, is_demo, frequency_note,
                                      inspection_scope)
    values (o, cp_def.code, '[DEMO] ' || cp_def.name, 'Punkt demonstracyjny – dostosuj zakres kontroli do warunków zakładu.',
            (select id from public.locations where org_id = o and code = 'L-' || cp_def.dep),
            (select id from public.departments where org_id = o and code = cp_def.dep),
            (select id from public.assets where org_id = o and inventory_no = cp_def.asset),
            (select id from _tpl where code = cp_def.tpl), cp_def.dur, true, true, true,
            case cp_def.tpl when 'FIRE' then 'co miesiąc' when 'MACH' then 'na każdej zmianie' else 'codziennie' end,
            case cp_def.tpl when 'MACH' then '{"osłony","wyłącznik awaryjny","wycieki","narzędzia"}'::text[]
                            when 'FIRE' then '{"dostępność","plomba","ciśnienie","przegląd"}'::text[]
                            else '{}'::text[] end)
    on conflict (org_id, code) do nothing;
  end loop;

  -- --------------------------------------------------------------- walk types (13) and templates (10)
  insert into public.walk_types(org_id, code, name, color, is_demo) values
    (o,'production_manager','Obchód kierownika produkcji','#1F6FB2',true),
    (o,'hse','Obchód BHP','#D9480F',true),
    (o,'maintenance','Obchód utrzymania ruchu','#5C7CFA',true),
    (o,'warehouse','Obchód magazynu','#2B8A3E',true),
    (o,'fire','Obchód przeciwpożarowy','#C92A2A',true),
    (o,'audit_5s','Audyt 5S','#F08C00',true),
    (o,'quality','Audyt jakościowy','#0B7285',true),
    (o,'closing','Obchód zamknięcia zakładu','#495057',true),
    (o,'machine_safety','Kontrola zabezpieczenia maszyn','#E8590C',true),
    (o,'order','Kontrola porządku','#82C91E',true),
    (o,'infrastructure','Kontrola infrastruktury','#7048E8',true),
    (o,'pre_shift','Kontrola przed rozpoczęciem zmiany','#1098AD',true),
    (o,'post_shift','Kontrola po zakończeniu zmiany','#868E96',true)
  on conflict (org_id, code) do nothing;

  for t_def in select * from (values
    ('production_manager','[DEMO] Obchód kierownika produkcji', '{PK-001,PK-005,PK-009,PK-012,PK-017,PK-007}', false),
    ('hse','[DEMO] Obchód BHP – hale produkcyjne', '{PK-001,PK-002,PK-008,PK-014,PK-015,PK-020,PK-031}', false),
    ('maintenance','[DEMO] Obchód utrzymania ruchu', '{PK-027,PK-028,PK-003,PK-016,PK-017,PK-005}', true),
    ('warehouse','[DEMO] Obchód magazynów', '{PK-021,PK-022,PK-023,PK-024,PK-025,PK-026}', true),
    ('fire','[DEMO] Obchód przeciwpożarowy', '{PK-004,PK-011,PK-019,PK-023,PK-036,PK-016,PK-020}', false),
    ('audit_5s','[DEMO] Audyt 5S', '{PK-010,PK-013,PK-021,PK-024,PK-029}', false),
    ('quality','[DEMO] Audyt jakościowy', '{PK-007,PK-030}', false),
    ('closing','[DEMO] Obchód zamknięcia zakładu', '{PK-001,PK-016,PK-020,PK-028,PK-034,PK-035}', true),
    ('pre_shift','[DEMO] Kontrola przed rozpoczęciem zmiany', '{PK-005,PK-009,PK-022,PK-031}', true),
    ('post_shift','[DEMO] Kontrola po zakończeniu zmiany', '{PK-005,PK-009,PK-010,PK-034}', true)
  ) t(typ, name, pts, ord)
  loop
    insert into public.walk_templates(org_id, walk_type_id, name, enforce_order, is_demo, description)
    values (o, (select id from public.walk_types where org_id = o and code = t_def.typ), t_def.name, t_def.ord, true,
            'Szablon demonstracyjny – dostosuj trasę i punkty do zakładu.')
    returning id into v_wtpl;
    i := 0;
    for v_cp in select cp.id from unnest(t_def.pts::text[]) with ordinality as u(code, n)
                join public.control_points cp on cp.org_id = o and cp.code = u.code order by u.n loop
      i := i + 1;
      insert into public.walk_template_points(org_id, template_id, control_point_id, position, required)
      values (o, v_wtpl, v_cp, i, true);
    end loop;
  end loop;

  -- schedules (assigned by role so they apply once users exist)
  insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, shift_id, offset_minutes, due_window_minutes, assignee_role, is_demo, days_of_week)
  select o, wt.id, '[DEMO] Przed każdą zmianą', 'before_production', null, 0, 30, 'shift_leader', true, '{1,2,3,4,5}'
  from public.walk_templates wt where wt.org_id = o and wt.name = '[DEMO] Kontrola przed rozpoczęciem zmiany';
  insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, offset_minutes, due_window_minutes, assignee_role, is_demo, days_of_week)
  select o, wt.id, '[DEMO] Po każdej zmianie', 'after_production', 0, 30, 'shift_leader', true, '{1,2,3,4,5}'
  from public.walk_templates wt where wt.org_id = o and wt.name = '[DEMO] Kontrola po zakończeniu zmiany';
  insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, time_of_day, due_window_minutes, assignee_role, is_demo, days_of_week)
  select o, wt.id, '[DEMO] Codzienny obchód UR', 'daily', '08:00', 240, 'maintenance_manager', true, '{1,2,3,4,5}'
  from public.walk_templates wt where wt.org_id = o and wt.name = '[DEMO] Obchód utrzymania ruchu';
  insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, time_of_day, due_window_minutes, assignee_role, is_demo, days_of_week)
  select o, wt.id, '[DEMO] Tygodniowy obchód BHP', 'weekly', '10:00', 480, 'hse_specialist', true, '{2}'
  from public.walk_templates wt where wt.org_id = o and wt.name = '[DEMO] Obchód BHP – hale produkcyjne';
  insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, time_of_day, day_of_month, due_window_minutes, assignee_role, is_demo)
  select o, wt.id, '[DEMO] Miesięczny obchód ppoż.', 'monthly', '09:00', 1, 1440, 'hse_specialist', true
  from public.walk_templates wt where wt.org_id = o and wt.name = '[DEMO] Obchód przeciwpożarowy';
  insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, time_of_day, due_window_minutes, assignee_role, is_demo, days_of_week)
  select o, wt.id, '[DEMO] Audyt 5S w piątki', 'weekly', '12:00', 240, 'shift_leader', true, '{5}'
  from public.walk_templates wt where wt.org_id = o and wt.name = '[DEMO] Audyt 5S';
  insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, time_of_day, due_window_minutes, assignee_role, is_demo, days_of_week)
  select o, wt.id, '[DEMO] Obchód kierownika produkcji', 'weekdays', '07:30', 120, 'production_manager', true, '{1,2,3,4,5}'
  from public.walk_templates wt where wt.org_id = o and wt.name = '[DEMO] Obchód kierownika produkcji';
  insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, interval_hours, window_start, window_end, due_window_minutes, assignee_role, is_demo, days_of_week)
  select o, wt.id, '[DEMO] Magazyn co 4 godziny', 'hourly', 4, '06:00', '18:00', 60, 'worker', true, '{1,2,3,4,5}'
  from public.walk_templates wt where wt.org_id = o and wt.name = '[DEMO] Obchód magazynów';
  insert into public.walk_schedules(org_id, walk_template_id, name, recurrence, time_of_day, due_window_minutes, assignee_role, is_demo, days_of_week)
  select o, wt.id, '[DEMO] Zamknięcie zakładu', 'daily', '22:00', 60, 'shift_leader', true, '{1,2,3,4,5}'
  from public.walk_templates wt where wt.org_id = o and wt.name = '[DEMO] Obchód zamknięcia zakładu';

  -- --------------------------------------------------------------- 10 instruction templates (drafts – need human approval)
  for t_def in select * from (values
    ('IS-001','Obsługa piły taśmowej do kłód','machine_operation','ROZ','M-ROZ-01'),
    ('IB-001','Bezpieczna praca przy linii gwoździującej','hse','PAL','M-PAL-01'),
    ('IP-001','Montaż palety 1200x800 – standard pracy','production','PAL',null),
    ('IP-002','Montaż nadstawki paletowej z zawiasami','workstation','NAD','M-NAD-01'),
    ('IJ-001','Pomiar wymiarów i wilgotności palety','quality','KJ',null),
    ('ISM-001','Przezbrojenie granulatora – zmiana matrycy (SMED)','smed','PEL','M-PEL-03'),
    ('IT-001','Codzienna obsługa autonomiczna sprężarki (TPM)','tpm','UR','M-UR-01'),
    ('I5S-001','Standard sprzątania stanowiska – 5S','five_s','NAD',null),
    ('IM-001','Załadunek palet na samochód','packing_loading','MWG',null),
    ('IA-001','Postępowanie w przypadku pożaru pyłu drzewnego','emergency','PEL',null)
  ) t(doc, title, cat, dep, asset)
  loop
    insert into public.instructions(org_id, doc_number, title, category, department_id, asset_id, workstation, is_demo, status)
    values (o, t_def.doc, '[DEMO] ' || t_def.title, t_def.cat::public.instruction_category,
            (select id from public.departments where org_id = o and code = t_def.dep),
            (select id from public.assets where org_id = o and inventory_no = t_def.asset),
            null, true, 'draft')
    on conflict (org_id, doc_number) do nothing
    returning id into v_ins;
    if v_ins is not null then
      insert into public.instruction_revisions(org_id, instruction_id, revision_no, content, change_note)
      values (o, v_ins, 1, jsonb_build_object(
        'purpose', 'Szablon demonstracyjny: ' || t_def.title || '. Treść wymaga weryfikacji przez specjalistę BHP i kierownika działu.',
        'ppe', case when t_def.cat in ('machine_operation','hse','smed','tpm','workstation','production')
                    then '["Okulary ochronne","Ochronniki słuchu","Rękawice antyprzecięciowe","Obuwie z podnoskiem"]'::jsonb
                    else '["Obuwie z podnoskiem","Kamizelka odblaskowa"]'::jsonb end,
        'hazards', '[{"text":"Ruchome elementy maszyn","severity":"high"},{"text":"Hałas","severity":"medium"},{"text":"Pył drzewny","severity":"medium"}]'::jsonb,
        'warnings', '["DANE DEMONSTRACYJNE – dostosuj do oceny ryzyka zawodowego i DTR maszyny."]'::jsonb,
        'steps', jsonb_build_array(
          jsonb_build_object('id','s1','title','Przygotowanie stanowiska','description','Sprawdź porządek, oświetlenie i drogi komunikacyjne. Załóż wymagane ŚOI.','media','[]'::jsonb),
          jsonb_build_object('id','s2','title','Kontrola przed uruchomieniem','description','Sprawdź osłony, wyłącznik awaryjny i stan narzędzi.','media','[]'::jsonb,
                             'warning','Nie uruchamiaj maszyny z uszkodzoną osłoną.'),
          jsonb_build_object('id','s3','title','Wykonanie czynności','description','Wykonuj pracę zgodnie z parametrami z DTR. Nie zbliżaj rąk do strefy niebezpiecznej.','media','[]'::jsonb,
                             'good_example', jsonb_build_object('text','Materiał podawany popychaczem'),
                             'bad_example', jsonb_build_object('text','Podawanie materiału ręką w strefie piły')),
          jsonb_build_object('id','s4','title','Zakończenie pracy','description','Wyłącz maszynę, odłącz zasilanie, usuń trociny, zgłoś usterki.','media','[]'::jsonb)),
        'videos', '[]'::jsonb), 'Wersja demonstracyjna');
    end if;
  end loop;

  -- link instructions to related control points
  update public.control_points cp set instruction_id = i.id
    from public.instructions i
   where cp.org_id = o and i.org_id = o and i.asset_id is not null and cp.asset_id = i.asset_id;
end $$;

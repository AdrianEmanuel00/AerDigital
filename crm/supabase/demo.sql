-- Date DEMO, opționale. Nu rulează automat și nu fac parte din migrații.
-- Firmele sunt inventate, au „[DEMO]” în nume și sursa „demo”; nu au telefon, email sau website real.
-- Adăugare: rulează fișierul în SQL Editor, după ce ai stabilit numele și parola.
-- Ștergere (elimină și activitățile, task-urile și istoricul lor):
--   delete from public.leads where source = 'demo';
do $$
declare
  ws uuid; o uuid; m uuid; l uuid; r record;
begin
  select workspace_id, user_id into ws, o from public.workspace_members where role = 'owner' and active order by joined_at limit 1;
  if ws is null then raise exception 'Stabilește întâi numele și parola: private.set_shared_access.'; end if;
  if exists (select 1 from public.leads where workspace_id = ws and source = 'demo') then raise exception 'Datele demo există deja.'; end if;
  select coalesce((select user_id from public.workspace_members where workspace_id = ws and active and user_id <> o order by joined_at limit 1), o) into m;

  for r in select * from (values
    ('Clinica Dentară Zâmbet',   'dental',        'Câmpina',   'Prahova', 'none',     'Programări online, acum doar la telefon', 4500, 'new',               0, true,  2,  null::numeric),
    ('Service Auto Pinul',       'auto_service',  'Sinaia',    'Prahova', 'outdated', 'Site-ul nu se vede bine pe telefon',      3200, 'qualified',         5, false, 4,  null),
    ('Pensiunea Valea Lină',     'hotel',         'Breaza',    'Prahova', 'outdated', 'Rezervări directe, fără comision',        6800, 'proposal_sent',    12, true,  -1, null),
    ('Salon Oglinda',            'beauty',        'Ploiești',  'Prahova', 'none',     'Prezentare cu galerie și prețuri',        2400, 'contacted',         8, true,  1,  null),
    ('Construct Temelia',        'construction',  'Brașov',    'Brașov',  'none',     'Portofoliu de lucrări',                   5500, 'negotiation',      19, false, 3,  null),
    ('Bistro La Fereastră',      'restaurant',    'Brașov',    'Brașov',  'unknown',  null,                                      null, 'to_verify',         2, false, null, null),
    ('Cabinet Avocat Balanța',   'law',           'București', 'București','working', null,                                      1900, 'replied',          10, true,  -2, null),
    ('Instal Robinetul',         'installations', 'Târgoviște','Dâmbovița','none',    'Să apară în căutările locale',            2800, 'meeting_scheduled', 6, false, null, null),
    ('Imobiliare Cheia',         'real_estate',   'București', 'București','outdated','Listări ușor de actualizat',              7500, 'won',              24, true,  null, 7200),
    ('Clinica Medicală Pulsul',  'medical',       'Pitești',   'Argeș',   'outdated', 'Formular de programare',                  5200, 'lost',             21, false, null, null)
  ) v(name, industry, city, county, site, need, value, status, age, mine, follow, won)
  loop
    insert into public.leads (workspace_id, company_name, industry, city, county, website_status, digital_need, estimated_value, source,
      assigned_to, created_by, next_follow_up_at, discovered_at, verified_at, created_at, notes)
    values (ws, '[DEMO] ' || r.name, r.industry, r.city, r.county, r.site, r.need, r.value, 'demo',
      case when r.mine then o else m end, case when r.mine then o else m end,
      now() + make_interval(days => r.follow), current_date - r.age, case when r.need is not null then current_date - r.age end,
      now() - make_interval(days => r.age), 'Exemplu inventat, pentru test.')
    returning id into l;

    if r.status not in ('new', 'to_verify', 'qualified') then
      insert into public.activities (workspace_id, lead_id, type, is_feedback, outcome, interest, details, created_by, happened_at)
      values (ws, l, 'call', true, case when r.status = 'lost' then 'not_interested' when r.status = 'contacted' then 'reception' else 'interested' end,
        case r.status when 'lost' then 'uninterested' when 'contacted' then null else 'interested' end, 'Discuție demo.',
        case when r.mine then o else m end, now() - make_interval(days => greatest(r.age - 2, 0)));
    end if;
    update public.leads set status = r.status, lost_reason = case when r.status = 'lost' then 'has_supplier' end, won_value = r.won where id = l and r.status <> 'new';
    if r.status in ('proposal_sent', 'new', 'meeting_scheduled') then
      insert into public.tasks (workspace_id, lead_id, kind, title, assigned_to, created_by, due_at, priority)
      values (ws, l, case r.status when 'new' then 'call' when 'meeting_scheduled' then 'meeting' else 'call_back' end,
        case r.status when 'new' then 'Primul apel' when 'meeting_scheduled' then 'Întâlnire de prezentare' else 'Revino după ofertă' end,
        case when r.mine then o else m end, o,
        case r.status when 'new' then date_trunc('day', now()) + interval '21 hours' when 'meeting_scheduled' then now() + interval '2 days' else now() - interval '1 day' end,
        'high');
    end if;
  end loop;
end $$;

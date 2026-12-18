-- Sichtbarkeit der Apps: wo eine App erscheint (bei Julius in Jarvis, im Lu-Cockpit, im User-Cockpit).
-- Nur Ja/Nein-Werte, keine Daten. Lesen darf jeder (die Cockpits brauchen es ohne Konto),
-- ändern nur Julius (Konto pan@haushalt.local, wie bei arbeitsbuch_daten). Bereits im Projekt „Privat“ ausgeführt.

create table if not exists public.app_sichtbarkeit (
  app_id       text primary key,
  jarvis       boolean not null default true,
  lu_cockpit   boolean not null default true,
  user_cockpit boolean not null default true,
  geaendert    timestamptz not null default now()
);

alter table public.app_sichtbarkeit enable row level security;

drop policy if exists app_sichtbarkeit_lesen on public.app_sichtbarkeit;
create policy app_sichtbarkeit_lesen on public.app_sichtbarkeit
  for select to anon, authenticated using (true);

drop policy if exists app_sichtbarkeit_aendern on public.app_sichtbarkeit;
create policy app_sichtbarkeit_aendern on public.app_sichtbarkeit
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'pan@haushalt.local')
  with check ((auth.jwt() ->> 'email') = 'pan@haushalt.local');

grant select on public.app_sichtbarkeit to anon, authenticated;
grant insert, update, delete on public.app_sichtbarkeit to authenticated;

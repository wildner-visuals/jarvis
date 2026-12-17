-- Jarvis Super-App, Phase 1: Gruppen mit Einladungscode, App-Auswahl, gemeinsame Tabelle "eintraege".
-- Im Supabase-SQL-Editor des Projekts "Privat" ausführen. Kann wiederholt werden.
-- Lässt bestehende Tabellen (jarvis_*, app_state, kb, td) und deren Regeln unverändert.
--
-- DANACH im Dashboard, in dieser Reihenfolge (erst dann können sich neue Personen anmelden):
--   1. Die Prüfliste ganz unten ansehen. Sie sollte LEER sein.
--   2. Authentication > Hooks > "Before User Created" > Postgres-Funktion public.sa_vor_registrierung einschalten.
--   3. Erst wenn 2 aktiv ist: Authentication > Sign In / Providers > "Allow new users to sign up" einschalten.
--      "Confirm email" eingeschaltet lassen.
-- Ohne Schritt 2 könnte sich jede fremde Person ein Konto anlegen.

begin;

-- Schutz: gibt es schon eine fremde Tabelle "eintraege", abbrechen statt still weiterzumachen
do $$ begin
  if to_regclass('public.eintraege') is not null and not exists (
    select 1 from information_schema.columns where table_schema = 'public' and table_name = 'eintraege' and column_name = 'herkunft_app'
  ) then raise exception 'Es gibt bereits eine andere Tabelle public.eintraege.'; end if;
end $$;

create table if not exists public.sa_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
create table if not exists public.sa_gruppen (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  erstellt_am timestamptz not null default now()
);
-- Codes getrennt, damit Mitglieder die Gruppe sehen, den Code aber nicht
create table if not exists public.sa_gruppen_codes (
  gruppe_id uuid primary key references public.sa_gruppen (id) on delete cascade,
  code text not null unique
);
create table if not exists public.sa_mitglieder (
  gruppe_id uuid not null references public.sa_gruppen (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  beigetreten_am timestamptz not null default now(),
  primary key (gruppe_id, user_id)
);
create table if not exists public.sa_app_wahl (
  besitzer_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  aus text[] not null default '{}'
);
create table if not exists public.eintraege (
  id uuid primary key default gen_random_uuid(),
  besitzer_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  gruppe_id uuid references public.sa_gruppen (id) on delete set null,
  herkunft_app text not null check (herkunft_app in ('jarvis','todo','habit','anouk','kochbuch','vergissmeinnicht','haus','bugoutbag')),
  ziel_app text check (ziel_app in ('jarvis','todo','habit','anouk','kochbuch','vergissmeinnicht','haus','bugoutbag')),
  datum date not null,
  titel text not null check (char_length(titel) between 1 and 200),
  inhalt text,
  erstellt_am timestamptz not null default now()
);
create index if not exists eintraege_datum on public.eintraege (datum);

-- ---------- Funktionen ----------
create or replace function public.sa_ist_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.sa_admins where user_id = auth.uid()) $$;

-- eigene Funktion, sonst würde die Regel auf sa_mitglieder sich selbst aufrufen
create or replace function public.sa_ist_mitglied(g uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.sa_mitglieder where gruppe_id = g and user_id = auth.uid()) $$;

-- 9 Zeichen ohne verwechselbare Buchstaben (kein 0/O, 1/I), z. B. K7P-4XQ-2MN
create or replace function public.sa_code_neu() returns text
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  zufall bytea := sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8'));
  c text := '';
begin
  for i in 0..8 loop
    c := c || substr(alphabet, (get_byte(zufall, i) % 32) + 1, 1);
    if i in (2, 5) then c := c || '-'; end if;
  end loop;
  return c;
end $$;

create or replace function public.sa_gruppe_anlegen(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  if not public.sa_ist_admin() then raise exception 'Nur Julius kann Gruppen anlegen.' using errcode = '42501'; end if;
  insert into public.sa_gruppen (name) values (btrim(p_name)) returning id into g;
  insert into public.sa_gruppen_codes (gruppe_id, code) values (g, public.sa_code_neu());
  insert into public.sa_mitglieder (gruppe_id, user_id) values (g, auth.uid());
  return g;
end $$;

create or replace function public.sa_code_erneuern(p_gruppe uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.sa_ist_admin() then raise exception 'Nur Julius kann Codes erzeugen.' using errcode = '42501'; end if;
  update public.sa_gruppen_codes set code = public.sa_code_neu() where gruppe_id = p_gruppe;
end $$;

-- Schreibweise egal (Kleinbuchstaben, ohne Bindestriche). Gibt den Gruppennamen zurück, bei falschem Code null.
create or replace function public.sa_code_finden(p_code text) returns uuid
language sql stable security definer set search_path = '' as
$$ select gruppe_id from public.sa_gruppen_codes
   where replace(code, '-', '') = regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g') $$;

create or replace function public.sa_beitreten(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare g uuid := public.sa_code_finden(p_code); n text;
begin
  if auth.uid() is null then raise exception 'Bitte anmelden.' using errcode = '42501'; end if;
  if g is null then return null; end if;
  insert into public.sa_mitglieder (gruppe_id, user_id) values (g, auth.uid()) on conflict do nothing;
  select name into n from public.sa_gruppen where id = g;
  return n;
end $$;

-- Registrierungs-Sperre (Auth Hook "Before User Created"): neues Konto nur mit gültigem Gruppencode
create or replace function public.sa_vor_registrierung(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if public.sa_code_finden(event -> 'user' -> 'user_metadata' ->> 'einladungscode') is null then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Der Einladungscode stimmt nicht.'));
  end if;
  return '{}'::jsonb;
end $$;

revoke all on function public.sa_ist_admin(), public.sa_ist_mitglied(uuid), public.sa_code_neu(), public.sa_gruppe_anlegen(text),
  public.sa_code_erneuern(uuid), public.sa_code_finden(text), public.sa_beitreten(text), public.sa_vor_registrierung(jsonb)
  from public, anon, authenticated;
grant execute on function public.sa_ist_admin(), public.sa_ist_mitglied(uuid), public.sa_gruppe_anlegen(text),
  public.sa_code_erneuern(uuid), public.sa_beitreten(text) to authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.sa_vor_registrierung(jsonb) to supabase_auth_admin;

-- ---------- Zugriffsregeln (Row Level Security) ----------
alter table public.sa_admins enable row level security;       -- keine Regel: nur über die Funktionen
alter table public.sa_gruppen enable row level security;
alter table public.sa_gruppen_codes enable row level security;
alter table public.sa_mitglieder enable row level security;
alter table public.sa_app_wahl enable row level security;
alter table public.eintraege enable row level security;

revoke all on public.sa_admins, public.sa_gruppen, public.sa_gruppen_codes, public.sa_mitglieder, public.sa_app_wahl, public.eintraege from anon, authenticated;
grant select on public.sa_gruppen, public.sa_gruppen_codes, public.sa_mitglieder to authenticated;
grant select, insert, update on public.sa_app_wahl to authenticated;
grant select, insert, update, delete on public.eintraege to authenticated;

drop policy if exists sa_gruppen_sehen on public.sa_gruppen;
create policy sa_gruppen_sehen on public.sa_gruppen for select to authenticated
  using (public.sa_ist_mitglied(id) or public.sa_ist_admin());

drop policy if exists sa_codes_sehen on public.sa_gruppen_codes;
create policy sa_codes_sehen on public.sa_gruppen_codes for select to authenticated
  using (public.sa_ist_admin());

drop policy if exists sa_mitglieder_sehen on public.sa_mitglieder;
create policy sa_mitglieder_sehen on public.sa_mitglieder for select to authenticated
  using (user_id = auth.uid() or public.sa_ist_mitglied(gruppe_id));

drop policy if exists sa_app_wahl_eigene on public.sa_app_wahl;
create policy sa_app_wahl_eigene on public.sa_app_wahl for all to authenticated
  using (besitzer_id = auth.uid()) with check (besitzer_id = auth.uid());

drop policy if exists eintraege_sehen on public.eintraege;
create policy eintraege_sehen on public.eintraege for select to authenticated
  using (besitzer_id = auth.uid() or (gruppe_id is not null and public.sa_ist_mitglied(gruppe_id)));
drop policy if exists eintraege_anlegen on public.eintraege;
create policy eintraege_anlegen on public.eintraege for insert to authenticated
  with check (besitzer_id = auth.uid() and (gruppe_id is null or public.sa_ist_mitglied(gruppe_id)));
drop policy if exists eintraege_aendern on public.eintraege;
create policy eintraege_aendern on public.eintraege for update to authenticated
  using (besitzer_id = auth.uid())
  with check (besitzer_id = auth.uid() and (gruppe_id is null or public.sa_ist_mitglied(gruppe_id)));
drop policy if exists eintraege_loeschen on public.eintraege;
create policy eintraege_loeschen on public.eintraege for delete to authenticated
  using (besitzer_id = auth.uid());

-- Julius als Admin eintragen (falls du ein anderes Konto nutzt, hier die E-Mail ändern)
insert into public.sa_admins (user_id) select id from auth.users where email = 'pan@haushalt.local' on conflict do nothing;

commit;

-- ---------- Prüfliste (sollte leer sein) ----------
-- Regeln, die jedem angemeldeten Konto etwas erlauben würden, also auch neuen Personen.
-- Erscheint hier eine Zeile: Registrierung NICHT einschalten, sondern erst klären.
select schemaname, tablename, policyname, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage', 'kb', 'td')
  and (roles && array['authenticated', 'public']::name[])
  and coalesce(qual, '') || coalesce(with_check, '') !~ '(haushalt\.local|auth\.uid|sa_ist_)';

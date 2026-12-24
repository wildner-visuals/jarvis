-- Gruppen-Funktionen aus dem Projekt „Privat“ (Stand 19.12.2026), gesichert ins Repo.
-- Nur zur Wiederherstellung: Die Funktionen sind in der Datenbank schon vorhanden.
-- Voraussetzung: Tabellen gruppen und gruppen_apps sowie die Funktion konto_app_erlaubt
-- (liegen in supabase-super-app.sql). Nicht ausführen, solange die Datenbank die Funktionen schon hat,
-- sonst werden sie nur ersetzt (CREATE OR REPLACE).

CREATE OR REPLACE FUNCTION public.grp_beitreten(p_code text)
 RETURNS TABLE(id uuid, name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.id, g.name from public.gruppen g where g.code = upper(trim(p_code))
$function$;

CREATE OR REPLACE FUNCTION public.grp_code_neu()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.grp_create(p_name text)
 RETURNS TABLE(id uuid, name text, code text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g public.gruppen;
begin
  if p_name is null or char_length(trim(p_name)) = 0 or char_length(p_name) > 40 then
    raise exception 'Ungültiger Gruppenname';
  end if;
  if (select count(*) from public.gruppen x where x.erstellt_am > now() - interval '1 hour') >= 30 then
    raise exception 'Gerade zu viele neue Gruppen. Bitte später noch einmal.';
  end if;
  insert into public.gruppen (name, code) values (trim(p_name), public.grp_code_neu()) returning * into g;
  return query select g.id, g.name, g.code;
end $function$;

CREATE OR REPLACE FUNCTION public.grp_lesen(p_code text, p_app text)
 RETURNS TABLE(data jsonb, stand timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select a.data, a.stand from public.gruppen_apps a
  join public.gruppen g on g.id = a.gruppe_id
  where g.code = upper(trim(p_code)) and a.app = p_app and public.konto_app_erlaubt(g.id, p_app)
$function$;

CREATE OR REPLACE FUNCTION public.grp_loeschen(p_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n int;
begin
  delete from public.gruppen g where g.code = upper(trim(p_code));
  get diagnostics n = row_count;
  return n > 0;
end $function$;

CREATE OR REPLACE FUNCTION public.grp_speichern(p_code text, p_app text, p_data jsonb)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare gid uuid; jetzt timestamptz := now();
begin
  if octet_length(p_data::text) > 5 * 1024 * 1024 then raise exception 'Daten zu groß (höchstens 5 MB)'; end if;
  select g.id into gid from public.gruppen g where g.code = upper(trim(p_code));
  if gid is null then raise exception 'Gruppencode unbekannt'; end if;
  if not public.konto_app_erlaubt(gid, p_app) then raise exception 'App nicht freigeschaltet'; end if;
  -- Zusammenführen statt ersetzen: Felder, die eine App nicht mitschickt (z. B. Heute-Einträge), bleiben erhalten
  insert into public.gruppen_apps (gruppe_id, app, data, stand) values (gid, p_app, p_data, jetzt)
  on conflict (gruppe_id, app) do update set data = public.gruppen_apps.data || excluded.data, stand = excluded.stand;
  return jetzt;
end $function$;

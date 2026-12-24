-- Projekt „Privat“: Rolle und Registrierung neuer Konten. Sicherung des Stands in der Datenbank.

CREATE OR REPLACE FUNCTION public.profil_anlegen()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'benutzername'), ''), split_part(new.email, '@', 1));
        r text := case split_part(new.email, '@', 1) when 'pan' then 'admin' when 'tinkerbell' then 'partner' else 'user' end;
begin
  if new.email like '%@haushalt.local' and r = 'user' then r := 'bestand'; end if;
  insert into public.profile (id, benutzername, email, rolle) values (new.id, n, new.email, r) on conflict do nothing;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.konto_registrieren(p_benutzername text, p_email text, p_passwort text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid := gen_random_uuid(); n text := trim(coalesce(p_benutzername,'')); m text := lower(trim(coalesce(p_email,'')));
begin
  if n !~ '^[A-Za-z0-9_.-]{3,20}$' then raise exception 'Benutzername: 3 bis 20 Zeichen (Buchstaben, Zahlen, _ . -)'; end if;
  if m !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(m) > 120 then raise exception 'E-Mail ungültig'; end if;
  if p_passwort is null or char_length(p_passwort) < 8 or char_length(p_passwort) > 72 then raise exception 'Passwort: 8 bis 72 Zeichen'; end if;
  if (select count(*) from public.profile where rolle = 'user' and angelegt > now() - interval '1 hour') >= 20 then
    raise exception 'Gerade zu viele neue Konten. Bitte später noch einmal.';
  end if;
  if exists (select 1 from auth.users where lower(email) = m) or exists (select 1 from public.profile where lower(benutzername) = lower(n)) then
    raise exception 'Benutzername oder E-Mail ist schon vergeben';
  end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', m,
          extensions.crypt(p_passwort, extensions.gen_salt('bf')), now(), '', '', '', '',
          '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object('benutzername', n, 'email_verified', true), now(), now());
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', m, 'email_verified', true), 'email', null, now(), now());
end $function$;

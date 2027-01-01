-- Acces comun: un singur nume și o singură parolă pentru toată agenția, cerute o dată la început.
-- În spate este un cont Supabase obișnuit, deci RLS protejează datele ca înainte.
-- Rulează din SQL Editor, la prima pornire sau ca să schimbi numele ori parola:
--   select private.set_shared_access('Numele', 'parola');
-- Parola nu se scrie în cod, în documentație sau în Git.

drop function private.bootstrap_workspace(text, text);

create function private.set_shared_access(p_name text, p_password text, p_workspace uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid := p_workspace;
  uid uuid;
  -- Oglindește loginEmail din aplicație. Domeniul .invalid nu există, deci nimeni nu poate primi emailuri de resetare.
  slug text := regexp_replace(private.fold(p_name), '[^a-z0-9]', '', 'g');
  mail text := slug || '@crm.invalid';
  token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if slug is null or length(slug) < 2 then raise exception 'Numele trebuie să aibă cel puțin 2 litere sau cifre'; end if;
  if p_password is null or length(p_password) < 8 or octet_length(p_password) > 72 then
    raise exception 'Parola trebuie să aibă între 8 și 72 de caractere';
  end if;

  if ws is null then select id into ws from public.workspaces order by created_at limit 1; end if;
  if ws is null then insert into public.workspaces (name) values (trim(p_name)) returning id into ws; end if;
  select user_id into uid from public.workspace_members where workspace_id = ws and role = 'owner' and active order by joined_at limit 1;

  if uid is not null then
    update auth.users set email = mail, encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now() where id = uid;
    update auth.identities set identity_data = identity_data || jsonb_build_object('email', mail), updated_at = now() where user_id = uid and provider = 'email';
    update public.profiles set full_name = trim(p_name), email = mail where id = uid;
    delete from auth.sessions where user_id = uid;
    return 'Numele și parola au fost schimbate. Dispozitivele deja conectate le vor cere din nou.';
  end if;

  delete from public.workspace_invitations where workspace_id = ws and accepted_at is null;
  insert into public.workspace_invitations (workspace_id, email, role, token_hash)
  values (ws, mail, 'owner', encode(sha256(convert_to(token, 'UTF8')), 'hex'));

  uid := gen_random_uuid();
  -- coloanele de tip token trebuie să fie șiruri goale; Supabase Auth nu acceptă NULL în ele la autentificare
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', mail,
    extensions.crypt(p_password, extensions.gen_salt('bf', 10)), now(), '{"provider":"email","providers":["email"]}',
    jsonb_build_object('full_name', trim(p_name), 'invite_token', token), now(), now(), '', '', '', '', '', '');
  insert into auth.identities (id, user_id, provider, provider_id, identity_data, created_at, updated_at)
  values (gen_random_uuid(), uid, 'email', uid::text, jsonb_build_object('sub', uid::text, 'email', mail, 'email_verified', true), now(), now());
  return 'Accesul este gata.';
end $$;
revoke all on function private.set_shared_access(text, text, uuid) from public, anon, authenticated, service_role;

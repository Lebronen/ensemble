-- RGPD : preuve du consentement, majorité, export des données et suppression du compte.

-- 1. Preuve d'acceptation des conditions et de la déclaration de majorité (données privées).
alter table public.private_profiles
  add column terms_version text,
  add column terms_accepted_at timestamptz,
  add column adult_confirmed_at timestamptz;

-- Le profil est créé à l'inscription. Sans acceptation des conditions ni déclaration de majorité,
-- l'inscription est refusée, y compris si quelqu'un appelle l'API d'inscription directement.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := new.raw_user_meta_data;
  lon double precision := (meta ->> 'longitude')::double precision;
  lat double precision := (meta ->> 'latitude')::double precision;
begin
  if coalesce(meta ->> 'terms_version', '') = '' or coalesce((meta ->> 'adult')::boolean, false) is not true then
    raise exception 'Conditions non acceptées ou majorité non déclarée' using errcode = '23514';
  end if;

  insert into public.profiles (id, first_name, instruments, looking_for, in_band, bio, city, city_code, location)
  values (
    new.id,
    meta ->> 'first_name',
    array(select jsonb_array_elements_text(meta -> 'instruments')),
    array(select jsonb_array_elements_text(meta -> 'looking_for')),
    (meta ->> 'in_band')::boolean,
    coalesce(meta ->> 'bio', ''),
    meta ->> 'city',
    meta ->> 'city_code',
    case
      when lon between -180 and 180 and lat between -90 and 90
        then extensions.st_setsrid(extensions.st_makepoint(lon, lat), 4326)::extensions.geography
    end
  );
  insert into public.private_profiles (id, last_name, terms_version, terms_accepted_at, adult_confirmed_at)
  values (new.id, meta ->> 'last_name', meta ->> 'terms_version', now(), now());
  return new;
end;
$$;

-- Acceptation des conditions (comptes créés avant leur mise en place, ou après une mise à jour),
-- avec déclaration de majorité si elle n'a pas encore été faite.
create function public.accept_terms(p_version text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.private_profiles
  set terms_version = p_version,
      terms_accepted_at = now(),
      adult_confirmed_at = coalesce(adult_confirmed_at, now())
  where id = (select auth.uid()) and char_length(p_version) between 1 and 40;
$$;

-- 2. Droit d'accès et à la portabilité : toutes mes données, dans un format lisible par machine.
create function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id)
  select jsonb_build_object(
    'exporte_le', now(),
    'compte', (
      select jsonb_build_object('email', u.email, 'cree_le', u.created_at, 'email_confirme_le', u.email_confirmed_at,
                                'derniere_connexion', u.last_sign_in_at)
      from auth.users u, me where u.id = me.id
    ),
    'donnees_privees', (
      select jsonb_build_object('nom', pp.last_name, 'conditions_version', pp.terms_version,
                                'conditions_acceptees_le', pp.terms_accepted_at, 'majorite_declaree_le', pp.adult_confirmed_at)
      from public.private_profiles pp, me where pp.id = me.id
    ),
    'profil', (
      select jsonb_build_object('prenom', p.first_name, 'instruments', p.instruments, 'recherche', p.looking_for,
                                'dans_un_groupe', p.in_band, 'bio', p.bio, 'commune', p.city, 'code_commune', p.city_code,
                                'rayon_de_recherche_km', p.search_radius_km, 'cree_le', p.created_at)
      from public.profiles p, me where p.id = me.id
    ),
    'likes_et_refus_envoyes', coalesce((
      select jsonb_agg(jsonb_build_object('profil', t.first_name, 'action', s.action, 'message', s.message,
                                          'le', s.updated_at) order by s.created_at)
      from public.swipes s join public.profiles t on t.id = s.target_id, me where s.swiper_id = me.id
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('de', case when m.sender_id = me.id then 'moi' else o.first_name end,
                                          'a', case when m.recipient_id = me.id then 'moi' else o.first_name end,
                                          'texte', m.body, 'envoye_le', m.created_at, 'lu_le', m.read_at)
                       order by m.created_at)
      from public.messages m
      join me on me.id in (m.sender_id, m.recipient_id)
      join public.profiles o on o.id = case when m.sender_id = me.id then m.recipient_id else m.sender_id end
    ), '[]'::jsonb),
    'personnes_bloquees', coalesce((
      select jsonb_agg(jsonb_build_object('profil', b2.first_name, 'le', b.created_at))
      from public.blocks b join public.profiles b2 on b2.id = b.blocked_id, me where b.blocker_id = me.id
    ), '[]'::jsonb),
    'signalements_envoyes', coalesce((
      select jsonb_agg(jsonb_build_object('motif', r.reason, 'precisions', r.details, 'statut', r.status, 'le', r.created_at))
      from public.reports r, me where r.reporter_id = me.id
    ), '[]'::jsonb)
  );
$$;

-- 3. Droit à l'effacement : supprime le compte et, en cascade, le profil, les likes, les matchs,
-- les messages et les blocages. Les signalements reçus sont conservés sans lien vers le compte supprimé.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;
  delete from auth.users where id = v_me;
end;
$$;

revoke execute on function public.accept_terms(text) from public, anon;
revoke execute on function public.export_my_data() from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.accept_terms(text) to authenticated;
grant execute on function public.export_my_data() to authenticated;
grant execute on function public.delete_my_account() to authenticated;

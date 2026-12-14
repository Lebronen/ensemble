-- Niveau par instrument : { "piano": "confirme", "chant": "debutant" }.
-- La colonne `level` est conservée et tenue à jour automatiquement (meilleur niveau, pour les filtres
-- et pour l'ancien code), ce qui rend la migration compatible dans les deux sens.

create function public.valid_instrument_levels(levels jsonb, instruments text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(levels) = 'object'
    and not exists (
      select 1 from jsonb_each(levels) e
      where e.key <> all (instruments)
         or jsonb_typeof(e.value) <> 'string'
         or e.value #>> '{}' not in ('debutant', 'intermediaire', 'confirme', 'professionnel')
    );
$$;

create function public.best_instrument_level(levels jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select e.value #>> '{}'
  from jsonb_each(coalesce(levels, '{}'::jsonb)) e
  order by array_position(array['debutant', 'intermediaire', 'confirme', 'professionnel'], e.value #>> '{}') desc nulls last
  limit 1;
$$;

alter table public.profiles add column instrument_levels jsonb not null default '{}';

-- Les profils qui avaient un niveau général l'appliquent à chacun de leurs instruments.
update public.profiles
set instrument_levels = (select coalesce(jsonb_object_agg(i, level), '{}'::jsonb) from unnest(instruments) i)
where level is not null;

alter table public.profiles
  add constraint profiles_instrument_levels_valid check (public.valid_instrument_levels(instrument_levels, instruments));

grant update (instrument_levels) on public.profiles to authenticated;

-- Retirer un instrument retire son niveau ; `level` suit le meilleur niveau.
create function public.sync_profile_level()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if jsonb_typeof(new.instrument_levels) = 'object' then
    new.instrument_levels := coalesce(
      (select jsonb_object_agg(e.key, e.value) from jsonb_each(new.instrument_levels) e where e.key = any (new.instruments)),
      '{}'::jsonb
    );
  end if;
  if new.instrument_levels <> '{}'::jsonb then
    new.level := public.best_instrument_level(new.instrument_levels);
  end if;
  return new;
end;
$$;

create trigger profiles_sync_level
  before insert or update of instrument_levels, instruments, level on public.profiles
  for each row execute function public.sync_profile_level();

-- L'inscription enregistre le niveau de chaque instrument.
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

  insert into public.profiles (
    id, first_name, instruments, looking_for, in_band, bio, city, city_code, location,
    genres, instrument_levels, goals, repertoire, availability
  )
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
    end,
    array(select jsonb_array_elements_text(coalesce(meta -> 'genres', '[]'::jsonb))),
    case
      when jsonb_typeof(meta -> 'instrument_levels') = 'object' then meta -> 'instrument_levels'
      -- Ancien formulaire : un niveau général appliqué à tous les instruments.
      when meta ->> 'level' is not null then
        coalesce((select jsonb_object_agg(i, meta ->> 'level') from jsonb_array_elements_text(meta -> 'instruments') i), '{}'::jsonb)
      else '{}'::jsonb
    end,
    array(select jsonb_array_elements_text(coalesce(meta -> 'goals', '[]'::jsonb))),
    array(select jsonb_array_elements_text(coalesce(meta -> 'repertoire', '[]'::jsonb))),
    array(select jsonb_array_elements_text(coalesce(meta -> 'availability', '[]'::jsonb)))
  );
  insert into public.private_profiles (id, last_name, terms_version, terms_accepted_at, adult_confirmed_at)
  values (new.id, meta ->> 'last_name', meta ->> 'terms_version', now(), now());
  return new;
end;
$$;

-- Les suggestions, les likes reçus et l'export renvoient aussi le niveau par instrument.
drop function public.discovery_candidates(integer, boolean, integer);

create function public.discovery_candidates(
  p_radius_km integer default 50,
  p_include_swiped boolean default false,
  p_limit integer default 300
)
returns table (
  id uuid, first_name text, instruments text[], looking_for text[], in_band boolean, bio text,
  city text, distance_km double precision, created_at timestamptz, my_action text,
  genres text[], level text, instrument_levels jsonb, goals text[], repertoire text[], availability text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select p.location from public.profiles p where p.id = (select auth.uid())
  )
  select
    c.id, c.first_name, c.instruments, c.looking_for, c.in_band, c.bio, c.city,
    case
      when me.location is not null and c.location is not null
        then extensions.st_distance(me.location, c.location) / 1000
    end as distance_km,
    c.created_at,
    s.action,
    c.genres, c.level, c.instrument_levels, c.goals, c.repertoire, c.availability
  from public.profiles c
  left join me on true
  left join public.swipes s on s.swiper_id = (select auth.uid()) and s.target_id = c.id
  where c.id <> (select auth.uid())
    and (p_include_swiped or s.action is null)
    and not public.blocked_between((select auth.uid()), c.id)
    and (
      p_radius_km is null or me.location is null or c.location is null
      or extensions.st_dwithin(me.location, c.location, p_radius_km * 1000)
    )
  order by distance_km nulls last, c.created_at desc
  limit least(greatest(coalesce(p_limit, 300), 1), 500);
$$;

drop function public.incoming_likes();

create function public.incoming_likes()
returns table (
  id uuid, first_name text, instruments text[], looking_for text[], in_band boolean, bio text,
  city text, message text, liked_at timestamptz,
  genres text[], level text, instrument_levels jsonb, goals text[], repertoire text[], availability text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.instruments, p.looking_for, p.in_band, p.bio, p.city, s.message, s.updated_at,
         p.genres, p.level, p.instrument_levels, p.goals, p.repertoire, p.availability
  from public.swipes s
  join public.profiles p on p.id = s.swiper_id
  where s.target_id = (select auth.uid())
    and s.action = 'like'
    and not exists (
      select 1 from public.swipes mine
      where mine.swiper_id = (select auth.uid()) and mine.target_id = s.swiper_id
    )
    and not public.blocked_between((select auth.uid()), p.id)
  order by s.updated_at desc
  limit 100;
$$;

revoke execute on function public.discovery_candidates(integer, boolean, integer) from public, anon;
revoke execute on function public.incoming_likes() from public, anon;
grant execute on function public.discovery_candidates(integer, boolean, integer) to authenticated;
grant execute on function public.incoming_likes() to authenticated;

-- L'export RGPD inclut le profil musical.
create or replace function public.export_my_data()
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
                                'rayon_de_recherche_km', p.search_radius_km, 'styles', p.genres,
                                'niveau', p.level, 'niveau_par_instrument', p.instrument_levels, 'objectifs', p.goals, 'repertoire', p.repertoire,
                                'disponibilites', p.availability, 'cree_le', p.created_at)
      from public.profiles p, me where p.id = me.id
    ),
    'medias', coalesce((
      select jsonb_agg(jsonb_build_object('type', pm.kind, 'format', pm.mime_type, 'taille_octets', pm.size_bytes,
                                          'ajoute_le', pm.created_at, 'adresse', '/media/' || pm.id)
                       order by pm.kind, pm.position)
      from public.profile_media pm, me where pm.profile_id = me.id
    ), '[]'::jsonb),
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

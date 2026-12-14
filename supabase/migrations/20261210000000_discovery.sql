-- Commune de l'utilisateur, likes / refus et suggestions de profils.

-- 1. Commune (code INSEE) : la position stockée est le centre de la commune, jamais une adresse précise.
alter table public.profiles
  add column city_code text constraint profiles_city_code_format check (city_code ~ '^[0-9][0-9AB][0-9]{3}$'),
  add constraint profiles_city_length check (char_length(city) between 1 and 100);

grant update (city_code) on public.profiles to authenticated;

-- Le profil reprend désormais la commune choisie à l'inscription.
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
  insert into public.private_profiles (id, last_name)
  values (new.id, meta ->> 'last_name');
  return new;
end;
$$;

-- 2. Likes et refus. Chacun ne voit que les siens : on ne peut pas savoir qui vous a refusé.
create table public.swipes (
  swiper_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  action text not null check (action in ('like', 'pass')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (swiper_id, target_id),
  check (swiper_id <> target_id)
);

create index swipes_target_idx on public.swipes (target_id) where action = 'like';

alter table public.swipes enable row level security;
revoke all on public.swipes from anon, authenticated;
grant select on public.swipes to authenticated;

create policy "Lecture de ses propres likes et refus" on public.swipes
  for select to authenticated using ((select auth.uid()) = swiper_id);

-- Enregistre un like ou un refus (modifiable) et indique s'il y a match.
-- Le match n'est révélé qu'au moment où l'on like soi-même, comme dans les applis de rencontre.
create function public.record_swipe(p_target uuid, p_action text)
returns boolean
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
  if p_action not in ('like', 'pass') then
    raise exception 'Action invalide' using errcode = '22023';
  end if;

  insert into public.swipes (swiper_id, target_id, action)
  values (v_me, p_target, p_action)
  on conflict (swiper_id, target_id) do update set action = excluded.action, updated_at = now();

  return p_action = 'like' and exists (
    select 1 from public.swipes s
    where s.swiper_id = p_target and s.target_id = v_me and s.action = 'like'
  );
end;
$$;

-- Profils avec lesquels l'intérêt est réciproque.
create function public.my_matches()
returns table (id uuid, first_name text, instruments text[], in_band boolean, city text, matched_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.instruments, p.in_band, p.city, greatest(mine.updated_at, theirs.updated_at)
  from public.swipes mine
  join public.swipes theirs on theirs.swiper_id = mine.target_id and theirs.target_id = mine.swiper_id
  join public.profiles p on p.id = mine.target_id
  where mine.swiper_id = (select auth.uid()) and mine.action = 'like' and theirs.action = 'like'
  order by 6 desc;
$$;

-- 3. Candidats aux suggestions : filtres stricts (soi exclu, rayon, profils déjà vus).
-- Le classement fin est fait par le site (packages/shared/src/matching.ts).
-- Exécutée avec les droits de l'utilisateur : elle ne voit que ce que la RLS lui permet de voir.
create function public.discovery_candidates(
  p_radius_km integer default 50,
  p_include_swiped boolean default false,
  p_limit integer default 300
)
returns table (
  id uuid, first_name text, instruments text[], looking_for text[], in_band boolean, bio text,
  city text, distance_km double precision, created_at timestamptz, my_action text
)
language sql
stable
security invoker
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
    s.action
  from public.profiles c
  left join me on true
  left join public.swipes s on s.swiper_id = (select auth.uid()) and s.target_id = c.id
  where c.id <> (select auth.uid())
    and (p_include_swiped or s.action is null)
    and (
      p_radius_km is null or me.location is null or c.location is null
      or extensions.st_dwithin(me.location, c.location, p_radius_km * 1000)
    )
  order by distance_km nulls last, c.created_at desc
  limit least(greatest(coalesce(p_limit, 300), 1), 500);
$$;

revoke execute on function public.record_swipe(uuid, text) from public, anon;
revoke execute on function public.my_matches() from public, anon;
revoke execute on function public.discovery_candidates(integer, boolean, integer) from public, anon;
grant execute on function public.record_swipe(uuid, text) to authenticated;
grant execute on function public.my_matches() to authenticated;
grant execute on function public.discovery_candidates(integer, boolean, integer) to authenticated;

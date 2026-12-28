-- Fil d'annonces autour d'un autre lieu que la ville du profil (ville choisie, ou ville la plus proche
-- de la position du membre). Nouvelle fonction : « ad_feed » ne change pas. Le lieu n'est pas enregistré.
create function public.ad_feed_around(
  p_longitude double precision, p_latitude double precision,
  p_radius_km integer default null, p_limit integer default 200
)
returns table (
  id uuid, title text, body text, seeking text[], genres text[], city text, distance_km double precision,
  created_at timestamptz, expires_at timestamptz,
  author_id uuid, author_first_name text, band_id uuid, band_name text,
  is_mine boolean, my_response_status text,
  category text, direction text, instruments text[], price_cents integer, price_unit text, condition text,
  photo_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography
      as location
    where p_longitude between -180 and 180 and p_latitude between -90 and 90
  )
  select
    a.id, a.title, a.body, a.seeking, a.genres, a.city,
    case when me.location is not null and a.location is not null
      then extensions.st_distance(me.location, a.location) / 1000 end,
    a.created_at, a.expires_at,
    a.author_id, p.first_name, a.band_id, b.name,
    public.manages_ad(a.id),
    (select r.status from public.ad_responses r where r.ad_id = a.id and r.responder_id = (select auth.uid())),
    a.category, a.direction, a.instruments, a.price_cents, a.price_unit, a.condition,
    (select m.id from public.ad_media m where m.ad_id = a.id order by m.position, m.created_at limit 1)
  from public.ads a
  join public.profiles p on p.id = a.author_id
  left join public.bands b on b.id = a.band_id
  left join me on true
  where a.status = 'open' and a.expires_at > now()
    and not public.blocked_between((select auth.uid()), a.author_id)
    and (
      p_radius_km is null or me.location is null or a.location is null
      or extensions.st_dwithin(me.location, a.location, p_radius_km * 1000)
    )
  order by a.created_at desc
  limit least(greatest(coalesce(p_limit, 200), 1), 500);
$$;

revoke execute on function public.ad_feed_around(double precision, double precision, integer, integer)
  from public, anon;
grant execute on function public.ad_feed_around(double precision, double precision, integer, integer)
  to authenticated;

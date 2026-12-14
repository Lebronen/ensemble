-- Groupes (avec leurs membres et leurs médias), annonces et réponses aux annonces.
-- Migration additive : rien d'existant n'est retiré, l'ancien code continue de fonctionner.

-- ============================================================================================
-- 1. Groupes
-- ============================================================================================

create table public.bands (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  bio text not null default '' check (char_length(bio) <= 1000),
  genres text[] not null default '{}'
    check (cardinality(genres) <= 8 and genres <@ array['rock', 'pop', 'metal', 'punk', 'blues', 'jazz', 'funk_soul', 'rap', 'electro', 'reggae', 'chanson', 'folk', 'classique', 'monde', 'autre']::text[]),
  -- Postes recherchés (instruments). Vide : le groupe est complet.
  seeking text[] not null default '{}' check (cardinality(seeking) <= 10),
  city text,
  city_code text,
  location extensions.geography(point, 4326),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index bands_location_idx on public.bands using gist (location);

-- Membres : un compte inscrit (invité, puis actif s'il accepte) ou un simple nom pour qui n'a pas de compte.
create table public.band_members (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete cascade,
  name text check (char_length(btrim(name)) between 1 and 50),
  instruments text[] not null default '{}' check (cardinality(instruments) <= 10),
  role text not null default 'member' check (role in ('admin', 'member')),
  status text not null default 'active' check (status in ('invited', 'active')),
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (band_id, profile_id),
  -- Un membre sans compte a un nom, n'est jamais administrateur et n'a pas d'invitation à accepter.
  check (profile_id is not null or (name is not null and role = 'member' and status = 'active'))
);

create index band_members_profile_idx on public.band_members (profile_id);

-- Vrai si l'utilisateur connecté administre ce groupe.
create function public.is_band_admin(p_band uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.band_members
    where band_id = p_band and profile_id = (select auth.uid()) and role = 'admin' and status = 'active'
  );
$$;

alter table public.bands enable row level security;
revoke all on public.bands from anon, authenticated;
grant select on public.bands to authenticated;
grant update (name, bio, genres, seeking, city, city_code, location) on public.bands to authenticated;

create policy "Groupes visibles par les membres connectés" on public.bands
  for select to authenticated using (true);
create policy "Modification par les administrateurs du groupe" on public.bands
  for update to authenticated using (public.is_band_admin(id)) with check (public.is_band_admin(id));

alter table public.band_members enable row level security;
revoke all on public.band_members from anon, authenticated;
grant select on public.band_members to authenticated;
grant update (instruments) on public.band_members to authenticated;

-- Les invitations en attente ne sont visibles que par la personne invitée et les administrateurs.
create policy "Membres visibles" on public.band_members
  for select to authenticated
  using (status = 'active' or profile_id = (select auth.uid()) or public.is_band_admin(band_id));
create policy "Instruments modifiables par les administrateurs ou soi-même" on public.band_members
  for update to authenticated
  using (public.is_band_admin(band_id) or profile_id = (select auth.uid()))
  with check (public.is_band_admin(band_id) or profile_id = (select auth.uid()));

-- Après un départ : le groupe garde toujours un administrateur. S'il n'a plus aucun membre inscrit, il disparaît.
create function public.keep_band_administered()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.bands where id = old.band_id) then
    return old;
  end if;
  if not exists (
    select 1 from public.band_members where band_id = old.band_id and profile_id is not null and status = 'active'
  ) then
    delete from public.bands where id = old.band_id;
  elsif not exists (select 1 from public.band_members where band_id = old.band_id and role = 'admin' and status = 'active') then
    update public.band_members set role = 'admin'
    where id = (
      select id from public.band_members
      where band_id = old.band_id and profile_id is not null and status = 'active'
      order by created_at limit 1
    );
  end if;
  return old;
end;
$$;

create trigger band_members_keep_admin
  after delete on public.band_members
  for each row execute function public.keep_band_administered();

-- Création d'un groupe : la personne qui le crée en devient administratrice.
create function public.create_band(
  p_name text, p_bio text, p_genres text[], p_seeking text[], p_my_instruments text[],
  p_city text, p_city_code text, p_location text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_band uuid;
begin
  if v_me is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;
  if (select count(*) from public.band_members where profile_id = v_me and role = 'admin') >= 5 then
    raise exception 'Vous administrez déjà 5 groupes' using errcode = '23514';
  end if;
  insert into public.bands (name, bio, genres, seeking, city, city_code, location, created_by)
  values (btrim(p_name), coalesce(p_bio, ''), coalesce(p_genres, '{}'), coalesce(p_seeking, '{}'),
          p_city, p_city_code, p_location::extensions.geography, v_me)
  returning id into v_band;
  insert into public.band_members (band_id, profile_id, instruments, role, status)
  values (v_band, v_me, coalesce(p_my_instruments, '{}'), 'admin', 'active');
  update public.profiles set in_band = true where id = v_me;
  return v_band;
end;
$$;

-- Inviter quelqu'un avec qui l'on est en contact (match ou réponse à une annonce acceptée).
create function public.invite_band_member(p_band uuid, p_profile uuid, p_instruments text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_band_admin(p_band) then
    raise exception 'Réservé aux administrateurs du groupe' using errcode = '42501';
  end if;
  if not public.is_matched_with(p_profile) then
    raise exception 'Vous ne pouvez inviter que vos contacts' using errcode = '42501';
  end if;
  insert into public.band_members (band_id, profile_id, instruments, role, status, invited_by)
  values (p_band, p_profile, coalesce(p_instruments, '{}'), 'member', 'invited', auth.uid())
  on conflict (band_id, profile_id) do nothing;
end;
$$;

-- Ajouter un membre qui n'a pas de compte (simple nom).
create function public.add_named_band_member(p_band uuid, p_name text, p_instruments text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_band_admin(p_band) then
    raise exception 'Réservé aux administrateurs du groupe' using errcode = '42501';
  end if;
  if (select count(*) from public.band_members where band_id = p_band) >= 30 then
    raise exception 'Trop de membres' using errcode = '23514';
  end if;
  insert into public.band_members (band_id, name, instruments) values (p_band, btrim(p_name), coalesce(p_instruments, '{}'));
end;
$$;

-- Accepter ou refuser une invitation.
create function public.answer_band_invitation(p_band uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if p_accept then
    update public.band_members set status = 'active'
    where band_id = p_band and profile_id = v_me and status = 'invited';
    if found then
      update public.profiles set in_band = true where id = v_me;
    end if;
  else
    delete from public.band_members where band_id = p_band and profile_id = v_me and status = 'invited';
  end if;
end;
$$;

-- Quitter un groupe.
create function public.leave_band(p_band uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.band_members where band_id = p_band and profile_id = (select auth.uid());
$$;

-- Retirer un membre (ou annuler une invitation). On ne se retire pas soi-même ainsi : on quitte le groupe.
create function public.remove_band_member(p_member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.band_members;
begin
  select * into v_row from public.band_members where id = p_member;
  if v_row.id is null or not public.is_band_admin(v_row.band_id) then
    raise exception 'Réservé aux administrateurs du groupe' using errcode = '42501';
  end if;
  if v_row.profile_id = auth.uid() then
    raise exception 'Utilisez « Quitter le groupe »' using errcode = '22023';
  end if;
  delete from public.band_members where id = p_member;
end;
$$;

-- Nommer ou retirer un administrateur. Le groupe garde toujours au moins un administrateur.
create function public.set_band_member_role(p_member uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.band_members;
begin
  select * into v_row from public.band_members where id = p_member;
  if v_row.id is null or not public.is_band_admin(v_row.band_id) then
    raise exception 'Réservé aux administrateurs du groupe' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'member') or v_row.profile_id is null or v_row.status <> 'active' then
    raise exception 'Seul un membre inscrit et actif peut être administrateur' using errcode = '22023';
  end if;
  if p_role = 'member' and v_row.role = 'admin'
     and (select count(*) from public.band_members where band_id = v_row.band_id and role = 'admin' and status = 'active') <= 1 then
    raise exception 'Le groupe doit garder au moins un administrateur' using errcode = '23514';
  end if;
  update public.band_members set role = p_role where id = p_member;
end;
$$;

-- Supprimer un groupe (administrateurs uniquement).
create function public.delete_band(p_band uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_band_admin(p_band) then
    raise exception 'Réservé aux administrateurs du groupe' using errcode = '42501';
  end if;
  delete from public.bands where id = p_band;
end;
$$;

-- ============================================================================================
-- 2. Médias des groupes (mêmes formats et limites que ceux des profils)
-- ============================================================================================

create table public.band_media (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands (id) on delete cascade,
  uploaded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  kind text not null check (kind in ('photo', 'audio', 'video')),
  storage_path text not null unique,
  mime_type text not null check (mime_type in (
    'image/webp', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/flac', 'audio/webm',
    'video/mp4', 'video/quicktime', 'video/webm'
  )),
  size_bytes integer not null check (size_bytes between 1 and 52428800),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  -- Les fichiers d'un groupe sont rangés dans bands/<groupe>/.
  check (storage_path like 'bands/' || band_id::text || '/%')
);

create index band_media_band_idx on public.band_media (band_id, kind, position);

alter table public.band_media enable row level security;
revoke all on public.band_media from anon, authenticated;
grant select, delete on public.band_media to authenticated;
grant insert (id, band_id, kind, storage_path, mime_type, size_bytes, position) on public.band_media to authenticated;
grant update (position) on public.band_media to authenticated;

create policy "Médias de groupe visibles par les membres" on public.band_media
  for select to authenticated using (true);
create policy "Ajout par les administrateurs" on public.band_media
  for insert to authenticated with check (public.is_band_admin(band_id));
create policy "Réordonner par les administrateurs" on public.band_media
  for update to authenticated using (public.is_band_admin(band_id)) with check (public.is_band_admin(band_id));
create policy "Suppression par les administrateurs" on public.band_media
  for delete to authenticated using (public.is_band_admin(band_id));

create function public.enforce_band_media_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := case new.kind when 'photo' then 6 when 'audio' then 3 else 2 end;
begin
  perform pg_advisory_xact_lock(hashtext('band_media:' || new.band_id::text));
  if (select count(*) from public.band_media where band_id = new.band_id and kind = new.kind) >= v_limit then
    raise exception 'Limite de médias atteinte' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger band_media_limit
  before insert on public.band_media
  for each row execute function public.enforce_band_media_limit();

-- Stockage : les administrateurs d'un groupe envoient et suppriment les fichiers de son dossier.
create function public.is_band_admin_folder(p_folder text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.band_members
    where band_id::text = p_folder and profile_id = (select auth.uid()) and role = 'admin' and status = 'active'
  );
$$;

create policy "Envoi de médias de groupe" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-media' and (storage.foldername(name))[1] = 'bands'
              and public.is_band_admin_folder((storage.foldername(name))[2]));
create policy "Suppression de médias de groupe" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = 'bands'
         and public.is_band_admin_folder((storage.foldername(name))[2]));

-- ============================================================================================
-- 3. Annonces et réponses
-- ============================================================================================

create table public.ads (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Annonce publiée au nom d'un groupe (sinon à titre personnel).
  band_id uuid references public.bands (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 5 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  -- Ce qui est recherché : des instruments, ou « groupe ».
  seeking text[] not null check (cardinality(seeking) between 1 and 10),
  genres text[] not null default '{}'
    check (cardinality(genres) <= 8 and genres <@ array['rock', 'pop', 'metal', 'punk', 'blues', 'jazz', 'funk_soul', 'rap', 'electro', 'reggae', 'chanson', 'folk', 'classique', 'monde', 'autre']::text[]),
  city text,
  city_code text,
  location extensions.geography(point, 4326),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  -- Une annonce expire au bout de 60 jours ; on peut la republier.
  expires_at timestamptz not null default now() + interval '60 days'
);

create index ads_open_idx on public.ads (created_at desc) where status = 'open';
create index ads_location_idx on public.ads using gist (location);
create index ads_author_idx on public.ads (author_id);
create index ads_band_idx on public.ads (band_id);

-- Vrai si l'utilisateur connecté gère cette annonce (son auteur, ou un administrateur du groupe).
create function public.manages_ad(p_ad uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ads a
    where a.id = p_ad and (a.author_id = (select auth.uid()) or (a.band_id is not null and public.is_band_admin(a.band_id)))
  );
$$;

alter table public.ads enable row level security;
revoke all on public.ads from anon, authenticated;
grant select, delete on public.ads to authenticated;
grant insert (band_id, title, body, seeking, genres, city, city_code, location) on public.ads to authenticated;
grant update (title, body, seeking, genres, city, city_code, location, status, expires_at) on public.ads to authenticated;

-- Lecture directe : seulement ses propres annonces. Les autres passent par ad_feed / ad_detail,
-- qui écartent les personnes bloquées.
-- Les règles portent sur les colonnes de la ligne (et non sur manages_ad, qui relit la table et
-- ne verrait pas une annonce en cours d'insertion).
create policy "Lecture de ses annonces" on public.ads
  for select to authenticated
  using (author_id = (select auth.uid()) or (band_id is not null and public.is_band_admin(band_id)));
create policy "Publication en son nom ou au nom de son groupe" on public.ads
  for insert to authenticated
  with check (author_id = (select auth.uid()) and (band_id is null or public.is_band_admin(band_id)));
create policy "Modification de ses annonces" on public.ads
  for update to authenticated
  using (author_id = (select auth.uid()) or (band_id is not null and public.is_band_admin(band_id)))
  with check (author_id = (select auth.uid()) or (band_id is not null and public.is_band_admin(band_id)));
create policy "Suppression de ses annonces" on public.ads
  for delete to authenticated
  using (author_id = (select auth.uid()) or (band_id is not null and public.is_band_admin(band_id)));

-- Au plus 10 annonces ouvertes par personne.
create function public.enforce_ad_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('ads:' || new.author_id::text));
  if (select count(*) from public.ads where author_id = new.author_id and status = 'open' and expires_at > now()) >= 10 then
    raise exception 'Limite de 10 annonces ouvertes atteinte' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger ads_limit
  before insert on public.ads
  for each row execute function public.enforce_ad_limit();

create table public.ad_responses (
  id uuid primary key default gen_random_uuid(),
  -- Une réponse acceptée survit à la suppression de l'annonce : la conversation qu'elle a ouverte reste.
  ad_id uuid references public.ads (id) on delete set null,
  responder_id uuid not null references public.profiles (id) on delete cascade,
  message text not null check (char_length(btrim(message)) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  -- Personne qui a accepté : c'est avec elle que la conversation s'ouvre.
  decided_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (ad_id, responder_id)
);

-- Supprimer une annonce efface les réponses qui n'ont pas ouvert de conversation.
create function public.drop_pending_ad_responses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.ad_responses where ad_id = old.id and status <> 'accepted';
  return old;
end;
$$;

create trigger ads_drop_pending_responses
  before delete on public.ads
  for each row execute function public.drop_pending_ad_responses();

create index ad_responses_responder_idx on public.ad_responses (responder_id);
create index ad_responses_decided_idx on public.ad_responses (decided_by) where status = 'accepted';

alter table public.ad_responses enable row level security;
revoke all on public.ad_responses from anon, authenticated;
grant select on public.ad_responses to authenticated;

create policy "Lecture de ses réponses et des réponses à ses annonces" on public.ad_responses
  for select to authenticated
  using (responder_id = (select auth.uid()) or public.manages_ad(ad_id));

-- Fil des annonces ouvertes, avec la distance et l'auteur (personnes bloquées exclues).
create function public.ad_feed(p_radius_km integer default null, p_limit integer default 200)
returns table (
  id uuid, title text, body text, seeking text[], genres text[], city text, distance_km double precision,
  created_at timestamptz, expires_at timestamptz,
  author_id uuid, author_first_name text, band_id uuid, band_name text,
  is_mine boolean, my_response_status text
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select p.location from public.profiles p where p.id = (select auth.uid()))
  select
    a.id, a.title, a.body, a.seeking, a.genres, a.city,
    case when me.location is not null and a.location is not null
      then extensions.st_distance(me.location, a.location) / 1000 end,
    a.created_at, a.expires_at,
    a.author_id, p.first_name, a.band_id, b.name,
    public.manages_ad(a.id),
    (select r.status from public.ad_responses r where r.ad_id = a.id and r.responder_id = (select auth.uid()))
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

-- Détail d'une annonce : ouverte, ou gérée par l'utilisateur, ou à laquelle il a répondu.
create function public.ad_detail(p_ad uuid)
returns table (
  id uuid, title text, body text, seeking text[], genres text[], city text, distance_km double precision,
  status text, created_at timestamptz, expires_at timestamptz,
  author_id uuid, author_first_name text, band_id uuid, band_name text,
  is_mine boolean, my_response_status text, my_response_message text
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select p.location from public.profiles p where p.id = (select auth.uid()))
  select
    a.id, a.title, a.body, a.seeking, a.genres, a.city,
    case when me.location is not null and a.location is not null
      then extensions.st_distance(me.location, a.location) / 1000 end,
    case when a.status = 'open' and a.expires_at <= now() then 'expired' else a.status end,
    a.created_at, a.expires_at,
    a.author_id, p.first_name, a.band_id, b.name,
    public.manages_ad(a.id), r.status, r.message
  from public.ads a
  join public.profiles p on p.id = a.author_id
  left join public.bands b on b.id = a.band_id
  left join me on true
  left join public.ad_responses r on r.ad_id = a.id and r.responder_id = (select auth.uid())
  where a.id = p_ad
    and not public.blocked_between((select auth.uid()), a.author_id)
    and ((a.status = 'open' and a.expires_at > now()) or public.manages_ad(a.id) or r.id is not null);
$$;

-- Répondre à une annonce : un court message, que l'auteur accepte ou refuse.
create function public.respond_to_ad(p_ad uuid, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_ad public.ads;
begin
  if v_me is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;
  select * into v_ad from public.ads where id = p_ad;
  if v_ad.id is null or v_ad.status <> 'open' or v_ad.expires_at <= now()
     or public.blocked_between(v_me, v_ad.author_id) then
    raise exception 'Annonce introuvable ou fermée' using errcode = 'P0002';
  end if;
  if public.manages_ad(p_ad) then
    raise exception 'Vous ne pouvez pas répondre à votre propre annonce' using errcode = '22023';
  end if;
  if v_ad.band_id is not null and exists (
    select 1 from public.band_members where band_id = v_ad.band_id and profile_id = v_me and status = 'active'
  ) then
    raise exception 'Vous faites déjà partie de ce groupe' using errcode = '22023';
  end if;
  insert into public.ad_responses (ad_id, responder_id, message) values (p_ad, v_me, btrim(p_message));
exception
  when unique_violation then
    raise exception 'Vous avez déjà répondu à cette annonce' using errcode = '23505';
end;
$$;

-- Accepter (ouvre la conversation) ou refuser une réponse.
create function public.decide_ad_response(p_response uuid, p_accept boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.ad_responses;
begin
  select * into v_row from public.ad_responses where id = p_response;
  if v_row.id is null or not public.manages_ad(v_row.ad_id) then
    raise exception 'Réponse introuvable' using errcode = 'P0002';
  end if;
  if public.blocked_between(auth.uid(), v_row.responder_id) then
    raise exception 'Réponse introuvable' using errcode = 'P0002';
  end if;
  update public.ad_responses
  set status = case when p_accept then 'accepted' else 'declined' end,
      decided_by = case when p_accept then auth.uid() end,
      decided_at = now()
  where id = p_response;
  return v_row.responder_id;
end;
$$;

-- Réponses reçues pour une annonce que l'on gère.
create function public.ad_responses_for(p_ad uuid)
returns table (
  id uuid, responder_id uuid, first_name text, instruments text[], instrument_levels jsonb, city text,
  message text, status text, created_at timestamptz, decided_by_me boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.responder_id, p.first_name, p.instruments, p.instrument_levels, p.city,
         r.message, r.status, r.created_at, r.decided_by = (select auth.uid())
  from public.ad_responses r
  join public.profiles p on p.id = r.responder_id
  where r.ad_id = p_ad and public.manages_ad(p_ad)
    and not public.blocked_between((select auth.uid()), r.responder_id)
  order by r.status = 'pending' desc, r.created_at desc;
$$;

-- ============================================================================================
-- 4. Messagerie : une réponse acceptée ouvre une conversation, comme un match
-- ============================================================================================

-- Vrai si l'utilisateur connecté a accepté la réponse de `p_other`, ou l'inverse.
create function public.ad_connected_with(p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ad_responses r
    where r.status = 'accepted'
      and ((r.responder_id = (select auth.uid()) and r.decided_by = p_other)
        or (r.responder_id = p_other and r.decided_by = (select auth.uid())))
  );
$$;

create or replace function public.is_matched_with(p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
           (exists (
              select 1 from public.swipes
              where swiper_id = (select auth.uid()) and target_id = p_other and action = 'like'
            )
            and exists (
              select 1 from public.swipes
              where swiper_id = p_other and target_id = (select auth.uid()) and action = 'like'
            ))
           or public.ad_connected_with(p_other)
         )
     and not public.blocked_between((select auth.uid()), p_other);
$$;

-- Les contacts issus d'une annonce apparaissent avec les matchs ; le message de la réponse
-- tient lieu de message de like.
create or replace function public.my_matches()
returns table (
  id uuid, first_name text, instruments text[], in_band boolean, city text,
  their_message text, my_message text, matched_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from (
  select distinct on (c.id) c.*
  from (
    select p.id, p.first_name, p.instruments, p.in_band, p.city, theirs.message as their_message, mine.message as my_message,
           greatest(mine.updated_at, theirs.updated_at) as matched_at
    from public.swipes mine
    join public.swipes theirs on theirs.swiper_id = mine.target_id and theirs.target_id = mine.swiper_id
    join public.profiles p on p.id = mine.target_id
    where mine.swiper_id = (select auth.uid()) and mine.action = 'like' and theirs.action = 'like'
    union all
    select p.id, p.first_name, p.instruments, p.in_band, p.city,
           case when r.responder_id = p.id then r.message end,
           case when r.responder_id = (select auth.uid()) then r.message end,
           r.decided_at
    from public.ad_responses r
    join public.profiles p on p.id = case when r.responder_id = (select auth.uid()) then r.decided_by else r.responder_id end
    where r.status = 'accepted'
      and ((select auth.uid()) = r.responder_id or (select auth.uid()) = r.decided_by)
  ) c
  where not public.blocked_between((select auth.uid()), c.id)
  order by c.id, c.matched_at desc
  ) latest
  order by latest.matched_at desc;
$$;

-- Annuler un match met aussi fin aux contacts issus d'une annonce.
create or replace function public.unmatch(p_other uuid)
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
  insert into public.swipes (swiper_id, target_id, action)
  values (v_me, p_other, 'pass')
  on conflict (swiper_id, target_id) do update set action = 'pass', message = null, updated_at = now();
  update public.ad_responses set status = 'declined', decided_at = now()
  where status = 'accepted'
    and ((responder_id = v_me and decided_by = p_other) or (responder_id = p_other and decided_by = v_me));
end;
$$;

-- ============================================================================================
-- 5. Export RGPD : groupes, annonces et réponses
-- ============================================================================================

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
    ), '[]'::jsonb),
    'groupes', coalesce((
      select jsonb_agg(jsonb_build_object('groupe', b.name, 'role', bm.role, 'statut', bm.status,
                                          'instruments', bm.instruments, 'depuis', bm.created_at))
      from public.band_members bm join public.bands b on b.id = bm.band_id, me where bm.profile_id = me.id
    ), '[]'::jsonb),
    'annonces', coalesce((
      select jsonb_agg(jsonb_build_object('titre', a.title, 'texte', a.body, 'recherche', a.seeking, 'styles', a.genres,
                                          'commune', a.city, 'statut', a.status, 'publiee_le', a.created_at,
                                          'expire_le', a.expires_at) order by a.created_at)
      from public.ads a, me where a.author_id = me.id
    ), '[]'::jsonb),
    'reponses_aux_annonces', coalesce((
      select jsonb_agg(jsonb_build_object('annonce', coalesce(a.title, '(annonce supprimée)'), 'message', r.message,
                                          'statut', r.status, 'le', r.created_at)
                       order by r.created_at)
      from public.ad_responses r left join public.ads a on a.id = r.ad_id, me where r.responder_id = me.id
    ), '[]'::jsonb)
  );
$$;

-- ============================================================================================
-- 6. Droits d'exécution
-- ============================================================================================

revoke execute on function public.is_band_admin(uuid) from public, anon;
revoke execute on function public.keep_band_administered() from public, anon, authenticated;
revoke execute on function public.create_band(text, text, text[], text[], text[], text, text, text) from public, anon;
revoke execute on function public.invite_band_member(uuid, uuid, text[]) from public, anon;
revoke execute on function public.add_named_band_member(uuid, text, text[]) from public, anon;
revoke execute on function public.answer_band_invitation(uuid, boolean) from public, anon;
revoke execute on function public.leave_band(uuid) from public, anon;
revoke execute on function public.remove_band_member(uuid) from public, anon;
revoke execute on function public.set_band_member_role(uuid, text) from public, anon;
revoke execute on function public.delete_band(uuid) from public, anon;
revoke execute on function public.enforce_band_media_limit() from public, anon, authenticated;
revoke execute on function public.is_band_admin_folder(text) from public, anon;
revoke execute on function public.manages_ad(uuid) from public, anon;
revoke execute on function public.enforce_ad_limit() from public, anon, authenticated;
revoke execute on function public.drop_pending_ad_responses() from public, anon, authenticated;
revoke execute on function public.ad_feed(integer, integer) from public, anon;
revoke execute on function public.ad_detail(uuid) from public, anon;
revoke execute on function public.respond_to_ad(uuid, text) from public, anon;
revoke execute on function public.decide_ad_response(uuid, boolean) from public, anon;
revoke execute on function public.ad_responses_for(uuid) from public, anon;
revoke execute on function public.ad_connected_with(uuid) from public, anon;

grant execute on function public.is_band_admin(uuid) to authenticated;
grant execute on function public.create_band(text, text, text[], text[], text[], text, text, text) to authenticated;
grant execute on function public.invite_band_member(uuid, uuid, text[]) to authenticated;
grant execute on function public.add_named_band_member(uuid, text, text[]) to authenticated;
grant execute on function public.answer_band_invitation(uuid, boolean) to authenticated;
grant execute on function public.leave_band(uuid) to authenticated;
grant execute on function public.remove_band_member(uuid) to authenticated;
grant execute on function public.set_band_member_role(uuid, text) to authenticated;
grant execute on function public.delete_band(uuid) to authenticated;
grant execute on function public.is_band_admin_folder(text) to authenticated;
grant execute on function public.manages_ad(uuid) to authenticated;
grant execute on function public.ad_feed(integer, integer) to authenticated;
grant execute on function public.ad_detail(uuid) to authenticated;
grant execute on function public.respond_to_ad(uuid, text) to authenticated;
grant execute on function public.decide_ad_response(uuid, boolean) to authenticated;
grant execute on function public.ad_responses_for(uuid) to authenticated;
grant execute on function public.ad_connected_with(uuid) to authenticated;

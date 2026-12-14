-- Sécurité de la messagerie : annuler un match, bloquer, signaler.
-- Migration additive : les fonctions existantes gardent leur signature (create or replace).

-- 1. Blocages. Chacun ne voit que les personnes qu'il a bloquées, jamais qui l'a bloqué.
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
grant select on public.blocks to authenticated;
create policy "Lecture de ses propres blocages" on public.blocks
  for select to authenticated using ((select auth.uid()) = blocker_id);

-- 2. Signalements : écrits par les membres, lus uniquement par l'équipe (Supabase Studio).
create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid references public.profiles (id) on delete set null,
  reported_id uuid references public.profiles (id) on delete set null,
  reason text not null check (reason in ('harcelement', 'contenu_inapproprie', 'arnaque', 'faux_profil', 'mineur', 'autre')),
  details text not null default '' check (char_length(details) <= 1000),
  message_id bigint references public.messages (id) on delete set null,
  -- Copie du message signalé, conservée même s'il est supprimé ensuite.
  message_body text,
  status text not null default 'ouvert' check (status in ('ouvert', 'traite', 'rejete')),
  created_at timestamptz not null default now()
);
create index reports_open_idx on public.reports (created_at) where status = 'ouvert';

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

-- Vrai si l'utilisateur connecté et p_other se sont bloqués, dans un sens ou dans l'autre.
-- Non exposée : utilisée seulement à l'intérieur des fonctions ci-dessous.
create function public.blocked_between(p_me uuid, p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = p_me and blocked_id = p_other) or (blocker_id = p_other and blocked_id = p_me)
  );
$$;
revoke execute on function public.blocked_between(uuid, uuid) from public, anon, authenticated;

-- 3. Annuler un match : mon like devient un refus. La conversation disparaît pour les deux,
-- plus aucun message ne peut être envoyé, et le profil ne m'est plus proposé.
create function public.unmatch(p_other uuid)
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
end;
$$;

-- Bloquer : annule le match et rend les deux profils invisibles l'un pour l'autre, partout.
create function public.block_user(p_other uuid)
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
  insert into public.blocks (blocker_id, blocked_id) values (v_me, p_other) on conflict do nothing;
  perform public.unmatch(p_other);
end;
$$;

-- Débloquer : la personne peut de nouveau être proposée, mais le match n'est pas rétabli.
create function public.unblock_user(p_other uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.blocks where blocker_id = (select auth.uid()) and blocked_id = p_other;
$$;

-- Signaler un profil, éventuellement un message précis reçu de lui.
create function public.report_user(p_other uuid, p_reason text, p_details text default '', p_message_id bigint default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_body text;
begin
  if v_me is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;
  if p_other = v_me or not exists (select 1 from public.profiles where id = p_other) then
    raise exception 'Profil introuvable' using errcode = '22023';
  end if;
  -- Seul un message reçu de cette personne peut être joint au signalement.
  if p_message_id is not null then
    select body into v_body from public.messages
    where id = p_message_id and sender_id = p_other and recipient_id = v_me;
    if v_body is null then
      raise exception 'Message introuvable' using errcode = '22023';
    end if;
  end if;
  insert into public.reports (reporter_id, reported_id, reason, details, message_id, message_body)
  values (v_me, p_other, p_reason, coalesce(btrim(p_details), ''), p_message_id, v_body);
end;
$$;

-- 4. Les personnes bloquées disparaissent de partout.
create or replace function public.is_matched_with(p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.swipes
           where swiper_id = (select auth.uid()) and target_id = p_other and action = 'like'
         )
     and exists (
           select 1 from public.swipes
           where swiper_id = p_other and target_id = (select auth.uid()) and action = 'like'
         )
     and not public.blocked_between((select auth.uid()), p_other);
$$;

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
  select p.id, p.first_name, p.instruments, p.in_band, p.city, theirs.message, mine.message,
         greatest(mine.updated_at, theirs.updated_at)
  from public.swipes mine
  join public.swipes theirs on theirs.swiper_id = mine.target_id and theirs.target_id = mine.swiper_id
  join public.profiles p on p.id = mine.target_id
  where mine.swiper_id = (select auth.uid()) and mine.action = 'like' and theirs.action = 'like'
    and not public.blocked_between((select auth.uid()), p.id)
  order by 8 desc;
$$;

create or replace function public.incoming_likes()
returns table (
  id uuid, first_name text, instruments text[], looking_for text[], in_band boolean, bio text,
  city text, message text, liked_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.instruments, p.looking_for, p.in_band, p.bio, p.city, s.message, s.updated_at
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

-- Passe en « security definer » pour pouvoir exclure ceux qui m'ont bloqué sans le révéler.
-- Elle ne renvoie que des colonnes déjà publiques et filtre toujours sur l'utilisateur connecté.
create or replace function public.discovery_candidates(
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
    s.action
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

revoke execute on function public.unmatch(uuid) from public, anon;
revoke execute on function public.block_user(uuid) from public, anon;
revoke execute on function public.unblock_user(uuid) from public, anon;
revoke execute on function public.report_user(uuid, text, text, bigint) from public, anon;
grant execute on function public.unmatch(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.report_user(uuid, text, text, bigint) to authenticated;

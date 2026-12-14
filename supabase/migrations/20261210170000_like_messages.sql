-- Message accompagnant un like (comme sur Hinge) et likes reçus.

alter table public.swipes
  add column message text constraint swipes_message_length check (char_length(message) between 1 and 200),
  add constraint swipes_message_only_on_like check (message is null or action = 'like');

-- Nouvelle signature : le message est facultatif. Un nouveau like sans message garde le message précédent.
drop function public.record_swipe(uuid, text);

create function public.record_swipe(p_target uuid, p_action text, p_message text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_message text := nullif(btrim(p_message), '');
begin
  if v_me is null then
    raise exception 'Non connecté' using errcode = '42501';
  end if;
  if p_action not in ('like', 'pass') then
    raise exception 'Action invalide' using errcode = '22023';
  end if;
  if p_action = 'pass' then
    v_message := null;
  end if;

  insert into public.swipes (swiper_id, target_id, action, message)
  values (v_me, p_target, p_action, v_message)
  on conflict (swiper_id, target_id) do update
    set action = excluded.action,
        message = case when excluded.action = 'like' then coalesce(excluded.message, public.swipes.message) end,
        updated_at = now();

  return p_action = 'like' and exists (
    select 1 from public.swipes s
    where s.swiper_id = p_target and s.target_id = v_me and s.action = 'like'
  );
end;
$$;

-- Likes reçus auxquels je n'ai pas encore répondu, avec leur message.
-- Comme sur Hinge, on voit qui vous a liké ; les refus, eux, restent invisibles.
create function public.incoming_likes()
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
  order by s.updated_at desc
  limit 100;
$$;

-- Les matchs incluent désormais les messages échangés au moment du like.
drop function public.my_matches();

create function public.my_matches()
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
  order by 8 desc;
$$;

revoke execute on function public.record_swipe(uuid, text, text) from public, anon;
revoke execute on function public.incoming_likes() from public, anon;
revoke execute on function public.my_matches() from public, anon;
grant execute on function public.record_swipe(uuid, text, text) to authenticated;
grant execute on function public.incoming_likes() to authenticated;
grant execute on function public.my_matches() to authenticated;

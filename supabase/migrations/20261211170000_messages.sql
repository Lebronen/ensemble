-- Messagerie entre personnes qui ont matché.

-- Vrai si l'utilisateur connecté et `p_other` se sont likés mutuellement.
-- Elle ne porte que sur soi : impossible de savoir si deux autres personnes ont matché.
create function public.is_matched_with(p_other uuid)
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
         );
$$;

create table public.messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);

create index messages_pair_idx on public.messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at desc);
create index messages_unread_idx on public.messages (recipient_id) where read_at is null;

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
grant insert (recipient_id, body) on public.messages to authenticated;

-- On ne lit que ses propres conversations.
create policy "Lecture de ses conversations" on public.messages
  for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));

-- On n'écrit qu'en son nom, et seulement à une personne avec qui l'on a matché.
create policy "Envoi entre personnes qui ont matché" on public.messages
  for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_matched_with(recipient_id));

-- L'expéditeur est toujours l'utilisateur connecté, quoi qu'envoie le client.
alter table public.messages alter column sender_id set default auth.uid();

-- Marque comme lus les messages reçus d'une personne.
create function public.mark_conversation_read(p_other uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.messages
  set read_at = now()
  where recipient_id = (select auth.uid()) and sender_id = p_other and read_at is null;
$$;

-- Conversations : un match, son dernier message et le nombre de messages non lus.
create function public.my_conversations()
returns table (
  id uuid, first_name text, instruments text[], city text,
  their_like_message text, my_like_message text, matched_at timestamptz,
  last_body text, last_at timestamptz, last_from_me boolean, unread integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id, m.first_name, m.instruments, m.city, m.their_message, m.my_message, m.matched_at,
    last.body, last.created_at, last.sender_id = (select auth.uid()),
    (select count(*)::integer from public.messages u
      where u.recipient_id = (select auth.uid()) and u.sender_id = m.id and u.read_at is null)
  from public.my_matches() m
  left join lateral (
    select msg.body, msg.created_at, msg.sender_id
    from public.messages msg
    where (msg.sender_id = (select auth.uid()) and msg.recipient_id = m.id)
       or (msg.sender_id = m.id and msg.recipient_id = (select auth.uid()))
    order by msg.created_at desc
    limit 1
  ) last on true
  order by coalesce(last.created_at, m.matched_at) desc;
$$;

revoke execute on function public.is_matched_with(uuid) from public, anon;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;
revoke execute on function public.my_conversations() from public, anon;
grant execute on function public.is_matched_with(uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.my_conversations() to authenticated;

-- Notifications par e-mail : like, match, message non lu, réponses aux annonces, invitations de groupe.
-- Les événements sont mis en file d'attente par la base ; le serveur du site les regroupe, vérifie les
-- choix de chaque membre et envoie les e-mails. Migration additive.

-- 1. Choix de chaque membre (tout est activé par défaut, désactivable dans « Mon profil » ou par le lien
--    présent dans chaque e-mail).
alter table public.private_profiles
  add column notify_likes boolean not null default true,
  add column notify_matches boolean not null default true,
  add column notify_messages boolean not null default true,
  add column notify_ads boolean not null default true,
  add column notify_bands boolean not null default true,
  -- Jeton secret du lien de désabonnement (fonctionne sans être connecté).
  add column unsubscribe_token uuid not null default gen_random_uuid() unique;

grant update (notify_likes, notify_matches, notify_messages, notify_ads, notify_bands) on public.private_profiles to authenticated;

-- 2. File d'attente : lisible et modifiable par le seul serveur (clé secrète), jamais par les membres.
create table public.notifications (
  id bigint generated always as identity primary key,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('like', 'match', 'message', 'ad_response', 'ad_accepted', 'band_invite')),
  actor_id uuid references public.profiles (id) on delete cascade,
  -- Annonce ou groupe concerné.
  ref_id uuid,
  created_at timestamptz not null default now(),
  send_after timestamptz not null default now(),
  sent_at timestamptz,
  cancelled_at timestamptz
);

create index notifications_due_idx on public.notifications (send_after) where sent_at is null and cancelled_at is null;
create index notifications_recipient_idx on public.notifications (recipient_id, kind, sent_at);

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;

create function public.queue_notification(p_recipient uuid, p_kind text, p_actor uuid, p_ref uuid, p_delay interval default '0')
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (recipient_id, kind, actor_id, ref_id, send_after)
  values (p_recipient, p_kind, p_actor, p_ref, now() + p_delay);
$$;

-- 3. Déclencheurs

-- Like : notifie la personne likée. S'il est réciproque, c'est un match : on notifie le match,
-- et le like en attente que l'on vient de « voir » est annulé.
create function public.notify_on_swipe()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.action <> 'like' or (tg_op = 'UPDATE' and old.action = 'like') then
    return new;
  end if;
  if exists (select 1 from public.swipes where swiper_id = new.target_id and target_id = new.swiper_id and action = 'like') then
    update public.notifications set cancelled_at = now()
    where recipient_id = new.swiper_id and actor_id = new.target_id and kind = 'like' and sent_at is null and cancelled_at is null;
    perform public.queue_notification(new.target_id, 'match', new.swiper_id, null);
  else
    perform public.queue_notification(new.target_id, 'like', new.swiper_id, null);
  end if;
  return new;
end;
$$;

create trigger swipes_notify
  after insert or update of action on public.swipes
  for each row execute function public.notify_on_swipe();

-- Message : e-mail seulement s'il est encore non lu 15 minutes plus tard.
create function public.notify_on_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.queue_notification(new.recipient_id, 'message', new.sender_id, null, interval '15 minutes');
  return new;
end;
$$;

create trigger messages_notify
  after insert on public.messages
  for each row execute function public.notify_on_message();

-- Réponse à une annonce : notifie l'auteur. Réponse acceptée : notifie la personne qui a répondu.
create function public.notify_on_ad_response()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  if tg_op = 'INSERT' then
    select author_id into v_author from public.ads where id = new.ad_id;
    if v_author is not null then
      perform public.queue_notification(v_author, 'ad_response', new.responder_id, new.ad_id);
    end if;
  elsif new.status = 'accepted' and old.status <> 'accepted' then
    perform public.queue_notification(new.responder_id, 'ad_accepted', new.decided_by, new.ad_id);
  end if;
  return new;
end;
$$;

create trigger ad_responses_notify
  after insert or update of status on public.ad_responses
  for each row execute function public.notify_on_ad_response();

-- Invitation dans un groupe.
create function public.notify_on_band_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'invited' and new.profile_id is not null then
    perform public.queue_notification(new.profile_id, 'band_invite', new.invited_by, new.band_id);
  end if;
  return new;
end;
$$;

create trigger band_members_notify
  after insert on public.band_members
  for each row execute function public.notify_on_band_invite();

-- 4. Fonctions du serveur d'envoi (clé secrète uniquement)

-- Notifications dues, avec tout ce qu'il faut pour décider et rédiger l'e-mail.
create function public.due_notifications(p_limit integer default 200)
returns table (
  id bigint, recipient_id uuid, kind text, actor_id uuid, ref_id uuid, created_at timestamptz,
  email text, first_name text, enabled boolean, unsubscribe_token uuid,
  actor_name text, ref_title text,
  still_unread boolean, already_emailed boolean, blocked boolean, last_like_email timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    n.id, n.recipient_id, n.kind, n.actor_id, n.ref_id, n.created_at,
    u.email, p.first_name,
    case n.kind
      when 'like' then pp.notify_likes
      when 'match' then pp.notify_matches
      when 'message' then pp.notify_messages
      when 'band_invite' then pp.notify_bands
      else pp.notify_ads
    end,
    pp.unsubscribe_token,
    a.first_name,
    case when n.kind = 'band_invite' then (select b.name from public.bands b where b.id = n.ref_id)
         else (select ad.title from public.ads ad where ad.id = n.ref_id) end,
    -- Message : encore au moins un message non lu de cette personne ?
    n.kind = 'message' and exists (
      select 1 from public.messages m
      where m.sender_id = n.actor_id and m.recipient_id = n.recipient_id and m.read_at is null
    ),
    -- Message : un e-mail a-t-il déjà été envoyé pour cette conversation depuis la dernière lecture ?
    n.kind = 'message' and exists (
      select 1 from public.notifications s
      where s.recipient_id = n.recipient_id and s.actor_id = n.actor_id and s.kind = 'message' and s.sent_at is not null
        and s.sent_at > coalesce((
          select max(m.read_at) from public.messages m where m.sender_id = n.actor_id and m.recipient_id = n.recipient_id
        ), '-infinity'::timestamptz)
    ),
    n.actor_id is not null and public.blocked_between(n.recipient_id, n.actor_id),
    (select max(s.sent_at) from public.notifications s where s.recipient_id = n.recipient_id and s.kind = 'like' and s.sent_at is not null)
  from public.notifications n
  join auth.users u on u.id = n.recipient_id
  join public.profiles p on p.id = n.recipient_id
  join public.private_profiles pp on pp.id = n.recipient_id
  left join public.profiles a on a.id = n.actor_id
  where n.sent_at is null and n.cancelled_at is null and n.send_after <= now()
    and u.email_confirmed_at is not null
  order by n.send_after
  limit least(greatest(coalesce(p_limit, 200), 1), 1000);
$$;

-- Enregistre le résultat d'un passage : envoyées, annulées, reportées (likes regroupés par jour).
-- Efface au passage les notifications traitées depuis plus de 30 jours.
create function public.settle_notifications(p_sent bigint[], p_cancelled bigint[], p_postponed bigint[], p_until timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set sent_at = now() where id = any (p_sent);
  update public.notifications set cancelled_at = now() where id = any (p_cancelled);
  update public.notifications set send_after = p_until where id = any (p_postponed);
  delete from public.notifications
  where coalesce(sent_at, cancelled_at) < now() - interval '30 days';
$$;

-- Désabonnement par le lien d'un e-mail (sans être connecté) : le jeton secret suffit.
create function public.unsubscribe_notifications(p_token uuid, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.private_profiles
  set notify_likes = case when p_kind in ('all', 'like') then false else notify_likes end,
      notify_matches = case when p_kind in ('all', 'match') then false else notify_matches end,
      notify_messages = case when p_kind in ('all', 'message') then false else notify_messages end,
      notify_ads = case when p_kind in ('all', 'ad_response', 'ad_accepted') then false else notify_ads end,
      notify_bands = case when p_kind in ('all', 'band_invite') then false else notify_bands end
  where unsubscribe_token = p_token;
  return found;
end;
$$;

revoke execute on function public.queue_notification(uuid, text, uuid, uuid, interval) from public, anon, authenticated;
revoke execute on function public.notify_on_swipe() from public, anon, authenticated;
revoke execute on function public.notify_on_message() from public, anon, authenticated;
revoke execute on function public.notify_on_ad_response() from public, anon, authenticated;
revoke execute on function public.notify_on_band_invite() from public, anon, authenticated;
revoke execute on function public.due_notifications(integer) from public, anon, authenticated;
revoke execute on function public.settle_notifications(bigint[], bigint[], bigint[], timestamptz) from public, anon, authenticated;
revoke execute on function public.unsubscribe_notifications(uuid, text) from public;
grant execute on function public.due_notifications(integer) to service_role;
grant execute on function public.settle_notifications(bigint[], bigint[], bigint[], timestamptz) to service_role;
grant execute on function public.unsubscribe_notifications(uuid, text) to anon, authenticated, service_role;

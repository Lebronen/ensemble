-- Toute la mise en relation passe désormais par les annonces : la recherche de profils façon appli de
-- rencontre (likes, refus, matchs) est supprimée. Un « contact » est une réponse à une annonce acceptée ;
-- c'est elle qui ouvre une conversation. Les likes et matchs existants (comptes de test) sont effacés.

-- 1. Contacts
create function public.is_contact_with(p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.ad_connected_with(p_other) and not public.blocked_between((select auth.uid()), p_other);
$$;

-- Personnes avec qui l'on est en contact, avec l'annonce et le message de la réponse qui a ouvert le contact.
create function public.my_contacts()
returns table (
  id uuid, first_name text, instruments text[], city text,
  ad_id uuid, ad_title text, their_message text, my_message text, connected_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from (
    select distinct on (p.id)
      p.id, p.first_name, p.instruments, p.city,
      r.ad_id, a.title,
      case when r.responder_id = p.id then r.message end,
      case when r.responder_id = (select auth.uid()) then r.message end,
      r.decided_at
    from public.ad_responses r
    join public.profiles p on p.id = case when r.responder_id = (select auth.uid()) then r.decided_by else r.responder_id end
    left join public.ads a on a.id = r.ad_id
    where r.status = 'accepted'
      and ((select auth.uid()) = r.responder_id or (select auth.uid()) = r.decided_by)
      and not public.blocked_between((select auth.uid()), p.id)
    order by p.id, r.decided_at desc
  ) latest
  order by latest.decided_at desc;
$$;

drop function public.my_conversations();

create function public.my_conversations()
returns table (
  id uuid, first_name text, instruments text[], city text, ad_title text,
  their_message text, my_message text, connected_at timestamptz,
  last_body text, last_at timestamptz, last_from_me boolean, unread integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id, c.first_name, c.instruments, c.city, c.ad_title, c.their_message, c.my_message, c.connected_at,
    last.body, last.created_at, last.sender_id = (select auth.uid()),
    (select count(*)::integer from public.messages u
      where u.recipient_id = (select auth.uid()) and u.sender_id = c.id and u.read_at is null)
  from public.my_contacts() c
  left join lateral (
    select msg.body, msg.created_at, msg.sender_id
    from public.messages msg
    where (msg.sender_id = (select auth.uid()) and msg.recipient_id = c.id)
       or (msg.sender_id = c.id and msg.recipient_id = (select auth.uid()))
    order by msg.created_at desc
    limit 1
  ) last on true
  order by coalesce(last.created_at, c.connected_at) desc;
$$;

-- Mettre fin à un contact : la réponse acceptée est déclinée, la conversation se ferme pour les deux.
create function public.end_contact(p_other uuid)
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
  update public.ad_responses set status = 'declined', decided_at = now()
  where status = 'accepted'
    and ((responder_id = v_me and decided_by = p_other) or (responder_id = p_other and decided_by = v_me));
end;
$$;

create or replace function public.block_user(p_other uuid)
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
  perform public.end_contact(p_other);
end;
$$;

-- La messagerie et les invitations de groupe s'appuient sur les contacts.
drop policy "Envoi entre personnes qui ont matché" on public.messages;
create policy "Envoi entre personnes en contact" on public.messages
  for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_contact_with(recipient_id));

create or replace function public.invite_band_member(p_band uuid, p_profile uuid, p_instruments text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_band_admin(p_band) then
    raise exception 'Réservé aux administrateurs du groupe' using errcode = '42501';
  end if;
  if not public.is_contact_with(p_profile) then
    raise exception 'Vous ne pouvez inviter que vos contacts' using errcode = '42501';
  end if;
  insert into public.band_members (band_id, profile_id, instruments, role, status, invited_by)
  values (p_band, p_profile, coalesce(p_instruments, '{}'), 'member', 'invited', auth.uid())
  on conflict (band_id, profile_id) do nothing;
end;
$$;

-- 2. Suppression des likes, refus et matchs
drop function public.record_swipe(uuid, text, text);
drop function public.discovery_candidates(integer, boolean, integer);
drop function public.incoming_likes();
drop function public.my_matches();
drop function public.unmatch(uuid);
drop function public.is_matched_with(uuid);
drop table public.swipes;
drop function public.notify_on_swipe();

-- 3. Notifications : plus de likes ni de matchs
delete from public.notifications where kind in ('like', 'match');
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check check (kind in ('message', 'ad_response', 'ad_accepted', 'band_invite'));
alter table public.private_profiles drop column notify_likes, drop column notify_matches;

drop function public.due_notifications(integer);

create function public.due_notifications(p_limit integer default 200)
returns table (
  id bigint, recipient_id uuid, kind text, actor_id uuid, ref_id uuid, created_at timestamptz,
  email text, first_name text, enabled boolean, unsubscribe_token uuid,
  actor_name text, ref_title text,
  still_unread boolean, already_emailed boolean, blocked boolean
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
    n.actor_id is not null and public.blocked_between(n.recipient_id, n.actor_id)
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

create or replace function public.unsubscribe_notifications(p_token uuid, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.private_profiles
  set notify_messages = case when p_kind in ('all', 'message') then false else notify_messages end,
      notify_ads = case when p_kind in ('all', 'ad_response', 'ad_accepted') then false else notify_ads end,
      notify_bands = case when p_kind in ('all', 'band_invite') then false else notify_bands end
  where unsubscribe_token = p_token;
  return found;
end;
$$;

-- 4. Réponses reçues : de quoi les classer (styles, disponibilités, distance à l'annonce, groupe).
drop function public.ad_responses_for(uuid);

create function public.ad_responses_for(p_ad uuid)
returns table (
  id uuid, responder_id uuid, first_name text, instruments text[], instrument_levels jsonb, city text,
  genres text[], availability text[], in_band boolean, distance_km double precision,
  message text, status text, created_at timestamptz, decided_by_me boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.responder_id, p.first_name, p.instruments, p.instrument_levels, p.city,
         p.genres, p.availability, p.in_band,
         case when a.location is not null and p.location is not null
           then extensions.st_distance(a.location, p.location) / 1000 end,
         r.message, r.status, r.created_at, r.decided_by = (select auth.uid())
  from public.ad_responses r
  join public.profiles p on p.id = r.responder_id
  join public.ads a on a.id = r.ad_id
  where r.ad_id = p_ad and public.manages_ad(p_ad)
    and not public.blocked_between((select auth.uid()), r.responder_id)
  order by r.created_at desc;
$$;

-- 5. Export RGPD sans les likes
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
                                'conditions_acceptees_le', pp.terms_accepted_at, 'majorite_declaree_le', pp.adult_confirmed_at,
                                'notifications', jsonb_build_object('messages', pp.notify_messages, 'annonces', pp.notify_ads,
                                                                    'groupes', pp.notify_bands))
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
      select jsonb_agg(jsonb_build_object('titre', a.title, 'texte', a.body, 'categorie', a.category, 'sens', a.direction,
                                          'instruments', a.instruments, 'prix_centimes', a.price_cents, 'unite_de_prix', a.price_unit,
                                          'etat', a.condition, 'recherche', a.seeking, 'styles', a.genres,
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

revoke execute on function public.is_contact_with(uuid) from public, anon;
revoke execute on function public.my_contacts() from public, anon;
revoke execute on function public.my_conversations() from public, anon;
revoke execute on function public.end_contact(uuid) from public, anon;
revoke execute on function public.due_notifications(integer) from public, anon, authenticated;
revoke execute on function public.ad_responses_for(uuid) from public, anon;
grant execute on function public.is_contact_with(uuid) to authenticated;
grant execute on function public.my_contacts() to authenticated;
grant execute on function public.my_conversations() to authenticated;
grant execute on function public.end_contact(uuid) to authenticated;
grant execute on function public.due_notifications(integer) to service_role;
grant execute on function public.ad_responses_for(uuid) to authenticated;

-- Notifications : changements de rôle dans un groupe (e-mail) et pastilles rouges dans le site.
--
-- 1. Nouveaux e-mails de groupe : nommé administrateur, n'est plus administrateur, retiré du groupe,
--    groupe supprimé (l'invitation existait déjà). Ils suivent le réglage « groupes » de chaque membre.
-- 2. Pastilles : la base compte, pour le membre connecté, ses messages non lus, les nouveautés de ses
--    annonces et celles de ses groupes depuis sa dernière visite des pages correspondantes.
-- Migration additive : l'ancien code continue de fonctionner tant que le nouveau n'est pas déployé.

-- ============================================================================================
-- 1. E-mails de groupe
-- ============================================================================================

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check check (kind in (
    'message', 'ad_response', 'ad_accepted',
    'band_invite', 'band_admin', 'band_unadmin', 'band_removed', 'band_deleted'
  ));

-- Nom du groupe au moment de l'événement : il reste lisible même après la suppression du groupe.
alter table public.notifications add column ref_label text;

-- Rôle modifié (nommé administrateur ou plus administrateur), retrait d'un membre par un administrateur.
-- Ce que l'on fait soi-même (quitter le groupe, refuser une invitation, supprimer son compte) ne
-- notifie personne ; les retraits faits par le serveur (modération, conservation des données) non plus.
create function public.notify_on_band_member_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_name text;
begin
  if tg_op = 'UPDATE' then
    if new.profile_id is null or new.status <> 'active' or new.role = old.role then
      return new;
    end if;
    -- Un changement de rôle pas encore envoyé est remplacé par le plus récent.
    update public.notifications set cancelled_at = now()
    where recipient_id = new.profile_id and kind in ('band_admin', 'band_unadmin') and ref_id = new.band_id
      and sent_at is null and cancelled_at is null;
    if new.profile_id = v_actor then
      return new;
    end if;
    -- Dernier administrateur parti : la promotion automatique a lieu dans sa session, mais il n'en est
    -- pas l'auteur. Seul un administrateur actif du groupe peut l'être.
    if not exists (
      select 1 from public.band_members
      where band_id = new.band_id and profile_id = v_actor and role = 'admin' and status = 'active'
    ) then
      v_actor := null;
    end if;
    select name into v_name from public.bands where id = new.band_id;
    insert into public.notifications (recipient_id, kind, actor_id, ref_id, ref_label)
    values (new.profile_id, case new.role when 'admin' then 'band_admin' else 'band_unadmin' end,
            v_actor, new.band_id, v_name);
    return new;
  end if;

  -- DELETE
  if old.profile_id is null then
    return old;
  end if;
  -- Invitation acceptée, refusée ou annulée : l'e-mail d'invitation pas encore parti n'a plus lieu d'être.
  if old.status = 'invited' then
    update public.notifications set cancelled_at = now()
    where recipient_id = old.profile_id and kind = 'band_invite' and ref_id = old.band_id
      and sent_at is null and cancelled_at is null;
    return old;
  end if;
  if v_actor is null or v_actor = old.profile_id then
    return old;
  end if;
  -- Groupe en cours de suppression : c'est la notification « groupe supprimé » qui s'en charge.
  select name into v_name from public.bands where id = old.band_id;
  if v_name is null then
    return old;
  end if;
  insert into public.notifications (recipient_id, kind, actor_id, ref_id, ref_label)
  values (old.profile_id, 'band_removed', v_actor, old.band_id, v_name);
  return old;
end;
$$;

create trigger band_members_notify_change
  after update of role or delete on public.band_members
  for each row execute function public.notify_on_band_member_change();

-- Invitation acceptée : même effet qu'une invitation retirée pour l'e-mail pas encore parti.
create function public.cancel_band_invite_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'invited' and new.status = 'active' and new.profile_id is not null then
    update public.notifications set cancelled_at = now()
    where recipient_id = new.profile_id and kind = 'band_invite' and ref_id = new.band_id
      and sent_at is null and cancelled_at is null;
  end if;
  return new;
end;
$$;

create trigger band_members_invite_answered
  after update of status on public.band_members
  for each row execute function public.cancel_band_invite_notification();

-- Groupe supprimé : prévient ses membres actifs inscrits, sauf la personne qui le supprime.
create function public.notify_on_band_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, kind, actor_id, ref_id, ref_label)
  select m.profile_id, 'band_deleted', auth.uid(), old.id, old.name
  from public.band_members m
  where m.band_id = old.id and m.profile_id is not null and m.status = 'active'
    and m.profile_id is distinct from auth.uid();
  return old;
end;
$$;

create trigger bands_notify_delete
  before delete on public.bands
  for each row execute function public.notify_on_band_delete();

create or replace function public.due_notifications(p_limit integer default 200)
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
    case
      when n.kind = 'message' then pp.notify_messages
      when n.kind like 'band\_%' then pp.notify_bands
      else pp.notify_ads
    end,
    pp.unsubscribe_token,
    a.first_name,
    -- Groupes : nom noté au moment de l'événement (le groupe a pu être supprimé ou renommé depuis).
    case when n.kind like 'band\_%' then coalesce(n.ref_label, (select b.name from public.bands b where b.id = n.ref_id))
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
      notify_bands = case when p_kind = 'all' or p_kind like 'band\_%' then false else notify_bands end
  where unsubscribe_token = p_token;
  return found;
end;
$$;

-- ============================================================================================
-- 2. Pastilles rouges
-- ============================================================================================

-- Dernière visite de « Mes annonces et réponses » et de « Groupes ». Valeur initiale : maintenant, pour
-- que les comptes existants ne voient pas d'anciennes nouveautés.
alter table public.private_profiles
  add column ads_seen_at timestamptz not null default now(),
  add column bands_seen_at timestamptz not null default now();

grant update (ads_seen_at, bands_seen_at) on public.private_profiles to authenticated;

-- Compteurs du membre connecté :
-- - messages : messages non lus ;
-- - annonces : réponses en attente reçues sur ses annonces (ou celles de ses groupes) et réponses
--   acceptées à ses propres réponses, depuis sa dernière visite de « Mes annonces et réponses » ;
-- - groupes : changements de rôle, retraits ou groupes supprimés depuis sa dernière visite de « Groupes » ;
-- - invitations : invitations dans un groupe en attente de réponse (comptées tant qu'on n'a pas répondu).
create function public.my_badges()
returns table (messages integer, ads integer, bands integer, band_invites integer)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select pp.id, pp.ads_seen_at, pp.bands_seen_at
    from public.private_profiles pp
    where pp.id = (select auth.uid())
  )
  select
    (select count(*)::integer from public.messages m, me
     where m.recipient_id = me.id and m.read_at is null),
    (select count(*)::integer from public.ad_responses r
       join public.ads a on a.id = r.ad_id, me
     where r.status = 'pending' and r.created_at > me.ads_seen_at
       and (a.author_id = me.id or (a.band_id is not null and exists (
         select 1 from public.band_members bm
         where bm.band_id = a.band_id and bm.profile_id = me.id and bm.role = 'admin' and bm.status = 'active')))
       and not public.blocked_between(me.id, r.responder_id))
    + (select count(*)::integer from public.ad_responses r
         left join public.ads a on a.id = r.ad_id, me
       where r.responder_id = me.id and r.status = 'accepted' and r.decided_at > me.ads_seen_at
         and (a.author_id is null or not public.blocked_between(me.id, a.author_id))),
    (select count(*)::integer from public.notifications n, me
     where n.recipient_id = me.id and n.kind in ('band_admin', 'band_unadmin', 'band_removed', 'band_deleted')
       and n.created_at > me.bands_seen_at),
    (select count(*)::integer from public.band_members bm, me
     where bm.profile_id = me.id and bm.status = 'invited')
  from me;
$$;

-- Événements récents de ses groupes (30 derniers jours), pour la page « Groupes ». `is_new` : survenu
-- depuis sa dernière visite.
create function public.my_band_events(p_limit integer default 10)
returns table (kind text, band_id uuid, band_name text, actor_name text, created_at timestamptz, is_new boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select n.kind, n.ref_id, n.ref_label,
         -- Personne bloquée ou suspendue : son prénom n'est pas montré.
         case when n.actor_id is not null and public.blocked_between(n.recipient_id, n.actor_id) then 'Un membre'
              else a.first_name end,
         n.created_at, n.created_at > pp.bands_seen_at
  from public.notifications n
  join public.private_profiles pp on pp.id = n.recipient_id
  left join public.profiles a on a.id = n.actor_id
  where n.recipient_id = (select auth.uid())
    and n.kind in ('band_admin', 'band_unadmin', 'band_removed', 'band_deleted')
    and n.created_at > now() - interval '30 days'
  order by n.created_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

-- Export RGPD : même fonction qu'auparavant, avec les dates de dernière visite.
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
                                'tutoriel_termine_le', pp.tutorial_done_at,
                                'annonces_consultees_le', pp.ads_seen_at, 'groupes_consultes_le', pp.bands_seen_at,
                                'derniere_activite', pp.last_seen_at,
                                'suspendu_jusqu_au', pp.suspended_until, 'motif_de_suspension', pp.suspension_reason,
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


revoke execute on function public.notify_on_band_member_change() from public, anon, authenticated;
revoke execute on function public.cancel_band_invite_notification() from public, anon, authenticated;
revoke execute on function public.notify_on_band_delete() from public, anon, authenticated;
revoke execute on function public.my_badges() from public, anon;
revoke execute on function public.my_band_events(integer) from public, anon;
grant execute on function public.my_badges() to authenticated;
grant execute on function public.my_band_events(integer) to authenticated;

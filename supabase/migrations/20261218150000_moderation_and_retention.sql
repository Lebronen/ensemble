-- Modération des signalements, suspension des comptes, suivi de l'activité (pour supprimer les comptes
-- inactifs depuis 2 ans, comme le prévoit la politique de confidentialité) et modification des annonces.
-- Migration additive : l'ancien code ignore les nouvelles colonnes et fonctions.

-- ============================================================================================
-- 1. Dernière activité et suspension
-- ============================================================================================

-- Données privées : lisibles par le seul membre, modifiables uniquement par le serveur (clé secrète).
alter table public.private_profiles
  add column last_seen_at timestamptz not null default now(),
  add column inactivity_warned_at timestamptz,
  add column suspended_until timestamptz,
  add column suspension_reason text check (char_length(suspension_reason) <= 1000);

create index private_profiles_last_seen_idx on public.private_profiles (last_seen_at);

-- Note la visite du membre connecté (au plus une fois par jour) et annule un éventuel avertissement
-- d'inactivité : revenir sur le site suffit à garder son compte.
create function public.touch_last_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.private_profiles
  set last_seen_at = now(), inactivity_warned_at = null
  where id = (select auth.uid()) and last_seen_at < now() - interval '1 day';
$$;

create function public.is_suspended(p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.private_profiles where id = p_profile and suspended_until > now()
  );
$$;

-- Une personne suspendue disparaît de partout, comme une personne bloquée : annonces, réponses,
-- conversations, invitations et notifications. Tout réapparaît à la fin d'une suspension temporaire.
create or replace function public.blocked_between(p_me uuid, p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.blocks
           where (blocker_id = p_me and blocked_id = p_other) or (blocker_id = p_other and blocked_id = p_me)
         )
      or public.is_suspended(p_other)
      or public.is_suspended(p_me);
$$;

-- ============================================================================================
-- 2. Signalements : annonces signalables, suivi du traitement
-- ============================================================================================

alter table public.reports
  add column ad_id uuid references public.ads (id) on delete set null,
  -- Copie du titre de l'annonce signalée, conservée même si elle est supprimée ensuite.
  add column ad_title text,
  add column handled_at timestamptz,
  -- Adresse e-mail du modérateur qui a classé le signalement.
  add column handled_by text check (char_length(handled_by) <= 320),
  add column moderator_note text check (char_length(moderator_note) <= 2000);

create function public.report_ad(p_ad uuid, p_reason text, p_details text default '')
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
  if v_ad.id is null or public.blocked_between(v_me, v_ad.author_id) then
    raise exception 'Annonce introuvable' using errcode = 'P0002';
  end if;
  if public.manages_ad(p_ad) then
    raise exception 'Vous ne pouvez pas signaler votre propre annonce' using errcode = '22023';
  end if;
  insert into public.reports (reporter_id, reported_id, reason, details, ad_id, ad_title)
  values (v_me, v_ad.author_id, p_reason, coalesce(btrim(p_details), ''), p_ad, v_ad.title);
end;
$$;

-- Signalements pour l'interface de modération (serveur uniquement), les ouverts en premier.
create function public.moderation_reports()
returns table (
  id bigint, status text, reason text, details text, created_at timestamptz,
  handled_at timestamptz, handled_by text, moderator_note text,
  message_id bigint, message_body text, message_exists boolean,
  ad_id uuid, ad_title text, ad_exists boolean,
  reporter_id uuid, reporter_name text,
  reported_id uuid, reported_name text, reported_email text,
  reported_suspended_until timestamptz, reports_against integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id, r.status, r.reason, r.details, r.created_at,
    r.handled_at, r.handled_by, r.moderator_note,
    r.message_id, r.message_body, r.message_id is not null and exists (select 1 from public.messages m where m.id = r.message_id),
    r.ad_id, r.ad_title, r.ad_id is not null and exists (select 1 from public.ads a where a.id = r.ad_id),
    r.reporter_id, rp.first_name,
    r.reported_id, tp.first_name, u.email,
    pp.suspended_until,
    (select count(*)::integer from public.reports o where o.reported_id = r.reported_id)
  from public.reports r
  left join public.profiles rp on rp.id = r.reporter_id
  left join public.profiles tp on tp.id = r.reported_id
  left join auth.users u on u.id = r.reported_id
  left join public.private_profiles pp on pp.id = r.reported_id
  order by r.status = 'ouvert' desc, r.created_at desc
  limit 500;
$$;

-- ============================================================================================
-- 3. Conservation : comptes inactifs et signalements traités
-- ============================================================================================

-- Comptes sans activité depuis 23 mois, pas encore prévenus : un e-mail leur annonce la suppression.
create function public.inactive_accounts_to_warn(p_limit integer default 100)
returns table (id uuid, email text, first_name text, last_seen_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select pp.id, u.email, p.first_name, pp.last_seen_at
  from public.private_profiles pp
  join auth.users u on u.id = pp.id
  join public.profiles p on p.id = pp.id
  where pp.last_seen_at < now() - interval '23 months'
    and pp.inactivity_warned_at is null
    and u.email_confirmed_at is not null
  order by pp.last_seen_at
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
$$;

create function public.mark_inactivity_warned(p_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.private_profiles set inactivity_warned_at = now() where id = any (p_ids);
$$;

-- Comptes à supprimer : inactifs depuis 2 ans et prévenus depuis au moins 30 jours, ou jamais confirmés
-- 30 jours après l'inscription (l'adresse ne permet pas de les prévenir).
create function public.inactive_accounts_to_delete(p_limit integer default 100)
returns table (id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from auth.users u
  left join public.private_profiles pp on pp.id = u.id
  where (pp.last_seen_at < now() - interval '2 years' and pp.inactivity_warned_at <= now() - interval '30 days')
     or (u.email_confirmed_at is null and u.created_at < now() - interval '30 days')
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
$$;

-- Supprime les signalements traités depuis plus d'un an ; renvoie leur nombre.
create function public.purge_handled_reports()
returns integer
language sql
security definer
set search_path = ''
as $$
  with deleted as (
    delete from public.reports
    where status in ('traite', 'rejete') and handled_at < now() - interval '1 year'
    returning 1
  )
  select count(*)::integer from deleted;
$$;

-- ============================================================================================
-- 4. Modification des annonces
-- ============================================================================================

alter table public.ads add column edited_at timestamptz;
grant update (edited_at) on public.ads to authenticated;

-- Le détail d'une annonce indique aussi sa date de modification.
drop function public.ad_detail(uuid);

create function public.ad_detail(p_ad uuid)
returns table (
  id uuid, title text, body text, seeking text[], genres text[], city text, distance_km double precision,
  status text, created_at timestamptz, expires_at timestamptz,
  author_id uuid, author_first_name text, band_id uuid, band_name text,
  is_mine boolean, my_response_status text, my_response_message text,
  category text, direction text, instruments text[], price_cents integer, price_unit text, condition text,
  edited_at timestamptz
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
    public.manages_ad(a.id), r.status, r.message,
    a.category, a.direction, a.instruments, a.price_cents, a.price_unit, a.condition,
    a.edited_at
  from public.ads a
  join public.profiles p on p.id = a.author_id
  left join public.bands b on b.id = a.band_id
  left join me on true
  left join public.ad_responses r on r.ad_id = a.id and r.responder_id = (select auth.uid())
  where a.id = p_ad
    and not public.blocked_between((select auth.uid()), a.author_id)
    and ((a.status = 'open' and a.expires_at > now()) or public.manages_ad(a.id) or r.id is not null);
$$;

-- ============================================================================================
-- 5. Export RGPD : dernière activité et suspension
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
                                'conditions_acceptees_le', pp.terms_accepted_at, 'majorite_declaree_le', pp.adult_confirmed_at,
                                'tutoriel_termine_le', pp.tutorial_done_at,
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

-- ============================================================================================
-- 6. Droits d'exécution
-- ============================================================================================

revoke execute on function public.touch_last_seen() from public, anon;
revoke execute on function public.is_suspended(uuid) from public, anon, authenticated;
revoke execute on function public.report_ad(uuid, text, text) from public, anon;
revoke execute on function public.moderation_reports() from public, anon, authenticated;
revoke execute on function public.inactive_accounts_to_warn(integer) from public, anon, authenticated;
revoke execute on function public.mark_inactivity_warned(uuid[]) from public, anon, authenticated;
revoke execute on function public.inactive_accounts_to_delete(integer) from public, anon, authenticated;
revoke execute on function public.purge_handled_reports() from public, anon, authenticated;
revoke execute on function public.ad_detail(uuid) from public, anon;

grant execute on function public.touch_last_seen() to authenticated;
grant execute on function public.report_ad(uuid, text, text) to authenticated;
grant execute on function public.ad_detail(uuid) to authenticated;
grant execute on function public.moderation_reports() to service_role;
grant execute on function public.inactive_accounts_to_warn(integer) to service_role;
grant execute on function public.mark_inactivity_warned(uuid[]) to service_role;
grant execute on function public.inactive_accounts_to_delete(integer) to service_role;
grant execute on function public.purge_handled_reports() to service_role;

-- Quand une annonce est supprimée, les conversations qu'elle a ouvertes restent (ad_responses.ad_id passe à
-- null). On garde désormais son titre sur les réponses, pour que la conversation indique toujours de quelle
-- annonce elle est partie. Le titre n'est pas conservé, et il est effacé, quand le compte de son auteur est
-- supprimé ou quand la modération retire l'annonce.

alter table public.ad_responses
  add column ad_title text check (char_length(ad_title) <= 100),
  -- Auteur de l'annonce supprimée, pour effacer le titre avec son compte. Pas de clé étrangère : le trigger
  -- sur profiles s'en charge.
  add column ad_author_id uuid;

-- Copie le titre avant la suppression : le trigger passe avant la mise à null de la clé étrangère.
create function public.keep_ad_title_on_responses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Lors de la suppression d'un compte, le profil est déjà supprimé quand ses annonces partent en cascade.
  update public.ad_responses set ad_title = old.title, ad_author_id = old.author_id
  where ad_id = old.id and exists (select 1 from public.profiles p where p.id = old.author_id);
  return old;
end;
$$;
revoke execute on function public.keep_ad_title_on_responses() from public, anon, authenticated;

create trigger ads_keep_title_on_responses
  before delete on public.ads
  for each row execute function public.keep_ad_title_on_responses();

-- Titres déjà copiés (annonce supprimée d'abord, compte ensuite) : effacés avec le compte de l'auteur, ou avec
-- celui de la personne qui a accepté, puisque la conversation disparaît.
create function public.forget_ad_titles_of_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.ad_responses set ad_title = null, ad_author_id = null
  where ad_title is not null and (ad_author_id = old.id or decided_by = old.id);
  return old;
end;
$$;
revoke execute on function public.forget_ad_titles_of_profile() from public, anon, authenticated;

create trigger profiles_forget_ad_titles
  before delete on public.profiles
  for each row execute function public.forget_ad_titles_of_profile();

-- Retrait par la modération (serveur uniquement) : le titre ne doit rester dans aucune conversation. La copie
-- dans reports.ad_title est conservée pour le suivi du signalement.
create function public.moderation_delete_ad(p_ad uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_responses uuid[];
begin
  -- Verrouille l'annonce : aucune nouvelle réponse ne peut arriver entre le relevé et la suppression.
  perform 1 from public.ads where id = p_ad for update;
  select array_agg(id) into v_responses from public.ad_responses where ad_id = p_ad;
  delete from public.ads where id = p_ad;
  update public.ad_responses set ad_title = null, ad_author_id = null where id = any (v_responses);
end;
$$;
revoke execute on function public.moderation_delete_ad(uuid) from public, anon, authenticated;
grant execute on function public.moderation_delete_ad(uuid) to service_role;

-- Même signature qu'avant : ad_id reste null pour une annonce supprimée, mais ad_title est conservé.
create or replace function public.my_contacts()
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
      r.ad_id, coalesce(a.title, r.ad_title),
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

-- Export RGPD : même fonction qu'auparavant, avec le titre conservé des annonces supprimées.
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
      select jsonb_agg(jsonb_build_object('annonce', coalesce(a.title, r.ad_title, '(annonce supprimée)'), 'message', r.message,
                                          'statut', r.status, 'le', r.created_at)
                       order by r.created_at)
      from public.ad_responses r left join public.ads a on a.id = r.ad_id, me where r.responder_id = me.id
    ), '[]'::jsonb)
  );
$$;

-- Annonces de toutes sortes : musiciens et groupes, matériel, cours, concerts et prestations,
-- salles et studios, autre. Avec un sens (propose / recherche), un prix et des photos.
-- Migration additive : les annonces existantes deviennent des recherches de musiciens.

alter table public.ads
  add column category text not null default 'musique'
    constraint ads_category_valid check (category in ('musique', 'materiel', 'cours', 'prestations', 'salles', 'autre')),
  add column direction text not null default 'request'
    constraint ads_direction_valid check (direction in ('offer', 'request')),
  -- Instruments concernés (matériel, cours, prestations…). Pour « musique », c'est `seeking` qui compte.
  add column instruments text[] not null default '{}'
    constraint ads_instruments_count check (cardinality(instruments) <= 10),
  add column price_cents integer
    constraint ads_price_range check (price_cents between 0 and 10000000),
  add column price_unit text
    constraint ads_price_unit_valid check (price_unit in ('total', 'heure', 'seance', 'jour', 'mois')),
  add column condition text
    constraint ads_condition_valid check (condition in ('neuf', 'tres_bon', 'bon', 'a_reparer'));

-- `seeking` n'est plus obligatoire que pour les recherches de musiciens ou de groupe.
alter table public.ads drop constraint ads_seeking_check;
alter table public.ads
  add constraint ads_seeking_count check (cardinality(seeking) <= 10),
  add constraint ads_music_needs_seeking check (category <> 'musique' or cardinality(seeking) >= 1),
  -- Une vente a toujours un prix.
  add constraint ads_sale_needs_price check (not (category = 'materiel' and direction = 'offer') or price_cents is not null);
alter table public.ads alter column seeking set default '{}';

grant insert (category, direction, instruments, price_cents, price_unit, condition) on public.ads to authenticated;
grant update (category, direction, instruments, price_cents, price_unit, condition) on public.ads to authenticated;

create index ads_category_idx on public.ads (category) where status = 'open';

-- Photos des annonces (6 au maximum), rangées dans ads/<annonce>/.
create table public.ad_media (
  id uuid primary key default gen_random_uuid(),
  ad_id uuid not null references public.ads (id) on delete cascade,
  uploaded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  kind text not null check (kind = 'photo'),
  storage_path text not null unique,
  mime_type text not null check (mime_type = 'image/webp'),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  check (storage_path like 'ads/' || ad_id::text || '/%')
);

create index ad_media_ad_idx on public.ad_media (ad_id, position);

alter table public.ad_media enable row level security;
revoke all on public.ad_media from anon, authenticated;
grant select, delete on public.ad_media to authenticated;
grant insert (id, ad_id, kind, storage_path, mime_type, size_bytes, position) on public.ad_media to authenticated;
grant update (position) on public.ad_media to authenticated;

create policy "Photos d'annonce visibles par les membres" on public.ad_media
  for select to authenticated using (true);
create policy "Ajout par qui gère l'annonce" on public.ad_media
  for insert to authenticated with check (public.manages_ad(ad_id));
create policy "Réordonner par qui gère l'annonce" on public.ad_media
  for update to authenticated using (public.manages_ad(ad_id)) with check (public.manages_ad(ad_id));
create policy "Suppression par qui gère l'annonce" on public.ad_media
  for delete to authenticated using (public.manages_ad(ad_id));

create function public.enforce_ad_media_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('ad_media:' || new.ad_id::text));
  if (select count(*) from public.ad_media where ad_id = new.ad_id) >= 6 then
    raise exception 'Limite de médias atteinte' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger ad_media_limit
  before insert on public.ad_media
  for each row execute function public.enforce_ad_media_limit();

-- Stockage : qui gère l'annonce envoie et supprime les fichiers de son dossier.
create function public.manages_ad_folder(p_folder text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ads a
    where a.id::text = p_folder
      and (a.author_id = (select auth.uid()) or (a.band_id is not null and public.is_band_admin(a.band_id)))
  );
$$;

create policy "Envoi de photos d'annonce" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-media' and (storage.foldername(name))[1] = 'ads'
              and public.manages_ad_folder((storage.foldername(name))[2]));
create policy "Suppression de photos d'annonce" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = 'ads'
         and public.manages_ad_folder((storage.foldername(name))[2]));

-- Le fil et le détail renvoient les nouvelles colonnes et la première photo.
drop function public.ad_feed(integer, integer);

create function public.ad_feed(p_radius_km integer default null, p_limit integer default 200)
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
  with me as (select p.location from public.profiles p where p.id = (select auth.uid()))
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

drop function public.ad_detail(uuid);

create function public.ad_detail(p_ad uuid)
returns table (
  id uuid, title text, body text, seeking text[], genres text[], city text, distance_km double precision,
  status text, created_at timestamptz, expires_at timestamptz,
  author_id uuid, author_first_name text, band_id uuid, band_name text,
  is_mine boolean, my_response_status text, my_response_message text,
  category text, direction text, instruments text[], price_cents integer, price_unit text, condition text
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
    a.category, a.direction, a.instruments, a.price_cents, a.price_unit, a.condition
  from public.ads a
  join public.profiles p on p.id = a.author_id
  left join public.bands b on b.id = a.band_id
  left join me on true
  left join public.ad_responses r on r.ad_id = a.id and r.responder_id = (select auth.uid())
  where a.id = p_ad
    and not public.blocked_between((select auth.uid()), a.author_id)
    and ((a.status = 'open' and a.expires_at > now()) or public.manages_ad(a.id) or r.id is not null);
$$;

-- L'export RGPD inclut la catégorie, le prix et l'état des annonces.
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

revoke execute on function public.ad_feed(integer, integer) from public, anon;
revoke execute on function public.ad_detail(uuid) from public, anon;
revoke execute on function public.enforce_ad_media_limit() from public, anon, authenticated;
revoke execute on function public.manages_ad_folder(text) from public, anon;
grant execute on function public.ad_feed(integer, integer) to authenticated;
grant execute on function public.ad_detail(uuid) to authenticated;
grant execute on function public.manages_ad_folder(text) to authenticated;

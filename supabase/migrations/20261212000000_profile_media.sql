-- Photos, vocaux et vidéos du profil.

create table public.profile_media (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('photo', 'audio', 'video')),
  storage_path text not null unique,
  mime_type text not null check (mime_type in (
    'image/webp', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/flac', 'audio/webm',
    'video/mp4', 'video/quicktime', 'video/webm'
  )),
  size_bytes integer not null check (size_bytes between 1 and 52428800),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  -- Chaque fichier est rangé dans le dossier de son propriétaire.
  check (storage_path like profile_id::text || '/%')
);

create index profile_media_profile_idx on public.profile_media (profile_id, kind, position);

alter table public.profile_media enable row level security;
revoke all on public.profile_media from anon, authenticated;
grant select, delete on public.profile_media to authenticated;
grant insert (id, kind, storage_path, mime_type, size_bytes, position) on public.profile_media to authenticated;
grant update (position) on public.profile_media to authenticated;

-- Comme les profils : visibles par les membres connectés, modifiables par leur seul propriétaire.
create policy "Médias visibles par les membres" on public.profile_media
  for select to authenticated using (true);
create policy "Ajout de ses médias" on public.profile_media
  for insert to authenticated with check (profile_id = (select auth.uid()));
create policy "Réordonner ses médias" on public.profile_media
  for update to authenticated using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
create policy "Suppression de ses médias" on public.profile_media
  for delete to authenticated using (profile_id = (select auth.uid()));

-- Nombre maximal de médias par type (mêmes limites que packages/shared/src/media.ts).
create function public.enforce_media_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := case new.kind when 'photo' then 6 when 'audio' then 3 else 2 end;
begin
  -- Sérialise les ajouts d'un même membre pour que deux envois simultanés ne dépassent pas la limite.
  perform pg_advisory_xact_lock(hashtext('profile_media:' || new.profile_id::text));
  if (select count(*) from public.profile_media where profile_id = new.profile_id and kind = new.kind) >= v_limit then
    raise exception 'Limite de médias atteinte' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger profile_media_limit
  before insert on public.profile_media
  for each row execute function public.enforce_media_limit();

-- Stockage des fichiers : privé, servi uniquement par le site aux membres connectés.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-media', 'profile-media', false, 52428800,
  array['image/webp', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/flac', 'audio/webm',
        'video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do nothing;

create policy "Lecture des médias de profil par les membres" on storage.objects
  for select to authenticated using (bucket_id = 'profile-media');
create policy "Envoi de médias dans son dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Suppression des médias de son dossier" on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- L'export RGPD inclut désormais la liste des médias.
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
                                'rayon_de_recherche_km', p.search_radius_km, 'cree_le', p.created_at)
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
    ), '[]'::jsonb)
  );
$$;

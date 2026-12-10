create extension if not exists postgis with schema extensions;

-- Profil public : seul le prénom est affiché aux autres membres.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 50),
  instruments text[] not null
    constraint profiles_instruments_count check (cardinality(instruments) between 1 and 10)
    constraint profiles_instruments_valid check (instruments <@ array[
      'chant', 'guitare', 'basse', 'batterie', 'percussions', 'piano', 'claviers', 'violon', 'alto',
      'violoncelle', 'contrebasse', 'flute', 'clarinette', 'hautbois', 'basson', 'saxophone', 'trompette',
      'trombone', 'cor', 'tuba', 'harpe', 'accordeon', 'mao', 'autre'
    ]::text[]),
  looking_for text[] not null
    constraint profiles_looking_for_count check (cardinality(looking_for) between 1 and 10)
    constraint profiles_looking_for_valid check (looking_for <@ array[
      'groupe', 'chant', 'guitare', 'basse', 'batterie', 'percussions', 'piano', 'claviers', 'violon', 'alto',
      'violoncelle', 'contrebasse', 'flute', 'clarinette', 'hautbois', 'basson', 'saxophone', 'trompette',
      'trombone', 'cor', 'tuba', 'harpe', 'accordeon', 'mao', 'autre'
    ]::text[]),
  in_band boolean not null,
  bio text not null default '' check (char_length(bio) <= 500),
  city text check (char_length(city) <= 100),
  location extensions.geography (point, 4326),
  created_at timestamptz not null default now()
);

create index profiles_location_idx on public.profiles using gist (location);

-- Données privées : visibles uniquement par leur propriétaire.
create table public.private_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  last_name text not null check (char_length(last_name) between 1 and 50)
);

alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;

-- Les profils ne sont visibles que par les membres connectés.
revoke all on public.profiles from anon;
revoke all on public.private_profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
revoke insert, update, delete on public.private_profiles from authenticated;
-- Seules les colonnes modifiables par l'utilisateur sont ouvertes à la modification.
grant update (first_name, instruments, looking_for, in_band, bio, city, location) on public.profiles to authenticated;
grant update (last_name) on public.private_profiles to authenticated;

create policy "Profils visibles par les membres" on public.profiles
  for select to authenticated using (true);
create policy "Modification de son propre profil" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Lecture de ses données privées" on public.private_profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Modification de ses données privées" on public.private_profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Crée le profil à l'inscription, à partir des données envoyées par le serveur du site.
-- Si elles sont absentes ou invalides, l'inscription entière échoue : aucun compte sans profil complet.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := new.raw_user_meta_data;
begin
  insert into public.profiles (id, first_name, instruments, looking_for, in_band, bio)
  values (
    new.id,
    meta ->> 'first_name',
    array(select jsonb_array_elements_text(meta -> 'instruments')),
    array(select jsonb_array_elements_text(meta -> 'looking_for')),
    (meta ->> 'in_band')::boolean,
    coalesce(meta ->> 'bio', '')
  );
  insert into public.private_profiles (id, last_name)
  values (new.id, meta ->> 'last_name');
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

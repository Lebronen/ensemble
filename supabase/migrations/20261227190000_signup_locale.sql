-- L'inscription enregistre la langue du compte : la confirmation de l'adresse ouvre la session sans
-- passer par la connexion, et les e-mails du site doivent déjà partir dans la bonne langue.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := new.raw_user_meta_data;
  lon double precision := (meta ->> 'longitude')::double precision;
  lat double precision := (meta ->> 'latitude')::double precision;
begin
  if coalesce(meta ->> 'terms_version', '') = '' or coalesce((meta ->> 'adult')::boolean, false) is not true then
    raise exception 'Conditions non acceptées ou majorité non déclarée' using errcode = '23514';
  end if;

  insert into public.profiles (
    id, first_name, instruments, looking_for, in_band, bio, city, city_code, location,
    genres, instrument_levels, goals, repertoire, availability
  )
  values (
    new.id,
    meta ->> 'first_name',
    array(select jsonb_array_elements_text(meta -> 'instruments')),
    array(select jsonb_array_elements_text(meta -> 'looking_for')),
    (meta ->> 'in_band')::boolean,
    coalesce(meta ->> 'bio', ''),
    meta ->> 'city',
    meta ->> 'city_code',
    case
      when lon between -180 and 180 and lat between -90 and 90
        then extensions.st_setsrid(extensions.st_makepoint(lon, lat), 4326)::extensions.geography
    end,
    array(select jsonb_array_elements_text(coalesce(meta -> 'genres', '[]'::jsonb))),
    case
      when jsonb_typeof(meta -> 'instrument_levels') = 'object' then meta -> 'instrument_levels'
      -- Ancien formulaire : un niveau général appliqué à tous les instruments.
      when meta ->> 'level' is not null then
        coalesce((select jsonb_object_agg(i, meta ->> 'level') from jsonb_array_elements_text(meta -> 'instruments') i), '{}'::jsonb)
      else '{}'::jsonb
    end,
    array(select jsonb_array_elements_text(coalesce(meta -> 'goals', '[]'::jsonb))),
    array(select jsonb_array_elements_text(coalesce(meta -> 'repertoire', '[]'::jsonb))),
    array(select jsonb_array_elements_text(coalesce(meta -> 'availability', '[]'::jsonb)))
  );
  insert into public.private_profiles (id, last_name, terms_version, terms_accepted_at, adult_confirmed_at, locale)
  values (
    new.id, meta ->> 'last_name', meta ->> 'terms_version', now(), now(),
    -- Métadonnées envoyées par le client : une valeur inconnue ne doit pas faire échouer l'inscription.
    case
      when meta ->> 'locale' in ('fr', 'en', 'es', 'de', 'it', 'pt', 'hu', 'ja', 'zh', 'ar') then meta ->> 'locale'
    end
  );
  return new;
end;
$$;

-- Comptes créés avant cette migration : reprendre la langue choisie à l'inscription.
update public.private_profiles pp
set locale = u.raw_user_meta_data ->> 'locale'
from auth.users u
where u.id = pp.id
  and pp.locale is null
  and u.raw_user_meta_data ->> 'locale' in ('fr', 'en', 'es', 'de', 'it', 'pt', 'hu', 'ja', 'zh', 'ar');

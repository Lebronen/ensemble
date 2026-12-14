-- Rayon de recherche par défaut, modifiable sur « Mon profil ». NULL : toute la France.
-- Migration purement additive : l'ancien code continue de fonctionner.
alter table public.profiles
  add column search_radius_km integer default 50
    constraint profiles_search_radius_valid check (search_radius_km in (10, 25, 50, 100));

grant update (search_radius_km) on public.profiles to authenticated;

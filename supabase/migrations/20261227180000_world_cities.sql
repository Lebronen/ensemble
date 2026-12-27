-- Villes du monde entier : en plus des codes INSEE des communes françaises, le code d'une ville peut
-- être « gn:<identifiant GeoNames> » (voir apps/web/app/lib/geo.server.ts). Même format que
-- CITY_CODE_PATTERN dans packages/shared.
alter table public.profiles drop constraint profiles_city_code_format;
alter table public.profiles
  add constraint profiles_city_code_format
  check (city_code ~ '^([0-9][0-9AB][0-9]{3}|gn:[1-9][0-9]{0,9})$');

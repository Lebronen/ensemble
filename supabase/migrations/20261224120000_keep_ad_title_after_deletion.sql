-- Quand une annonce est supprimée, les conversations qu'elle a ouvertes restent (ad_responses.ad_id passe à
-- null). On garde désormais son titre sur les réponses, pour que la conversation indique toujours de quelle
-- annonce elle est partie.

alter table public.ad_responses
  add column ad_title text check (char_length(ad_title) <= 100);

-- Copie le titre avant la suppression : le trigger passe avant la mise à null de la clé étrangère.
create function public.keep_ad_title_on_responses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.ad_responses set ad_title = old.title where ad_id = old.id;
  return old;
end;
$$;
revoke execute on function public.keep_ad_title_on_responses() from public, anon, authenticated;

create trigger ads_keep_title_on_responses
  before delete on public.ads
  for each row execute function public.keep_ad_title_on_responses();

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

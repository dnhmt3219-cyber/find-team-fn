-- Track recently active signed-in players without exposing player identities.
create table if not exists public.online_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen timestamptz not null default now()
);

alter table public.online_presence enable row level security;

drop policy if exists "Players can register their own presence" on public.online_presence;
create policy "Players can register their own presence"
on public.online_presence for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Players can update their own presence" on public.online_presence;
create policy "Players can update their own presence"
on public.online_presence for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Players can read their own presence" on public.online_presence;
create policy "Players can read their own presence"
on public.online_presence for select to authenticated
using (auth.uid() = user_id);

grant select, insert, update on public.online_presence to authenticated;

create or replace function public.online_players_count()
returns integer
language sql
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.online_presence
  where last_seen > now() - interval '90 seconds';
$$;

revoke all on function public.online_players_count() from public;
grant execute on function public.online_players_count() to anon, authenticated;

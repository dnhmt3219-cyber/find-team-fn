-- FIND TEAM FN: make open listings readable by every visitor/account.
-- Run once in Supabase Dashboard > SQL Editor > New query.

grant select on table public.team_listings to anon, authenticated;
grant insert, update, delete on table public.team_listings to authenticated;

alter table public.team_listings enable row level security;

drop policy if exists "Open listings are public" on public.team_listings;
drop policy if exists "Anyone can read open listings" on public.team_listings;
drop policy if exists "Users can create own listings" on public.team_listings;
drop policy if exists "Authenticated users create own listings" on public.team_listings;
drop policy if exists "Owners can update listings" on public.team_listings;
drop policy if exists "Owners update own listings" on public.team_listings;
drop policy if exists "Owners can delete listings" on public.team_listings;
drop policy if exists "Owners delete own listings" on public.team_listings;

create policy "Anyone can read open listings"
on public.team_listings
for select
to anon, authenticated
using (status = 'open' or auth.uid() = owner_id);

create policy "Authenticated users create own listings"
on public.team_listings
for insert
to authenticated
with check (auth.uid() = owner_id);

create policy "Owners update own listings"
on public.team_listings
for update
to authenticated
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

create policy "Owners delete own listings"
on public.team_listings
for delete
to authenticated
using (auth.uid() = owner_id);

-- Turn on Supabase Realtime for cross-browser listing updates, without duplicating publication entries.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'team_listings'
  ) then
    alter publication supabase_realtime add table public.team_listings;
  end if;
end
$$;

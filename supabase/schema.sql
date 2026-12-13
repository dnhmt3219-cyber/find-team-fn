-- FIND TEAM FN database schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  epic_name text not null unique,
  region text not null,
  platform text not null default 'PC',
  input_type text not null default 'Keyboard & Mouse',
  languages text[] not null default array['English']::text[],
  pr integer not null default 0 check (pr >= 0),
  discord_username text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  epic_name text not null,
  region text not null,
  tournament text not null,
  mode text not null,
  players_needed integer not null check (players_needed between 1 and 3),
  pr integer not null default 0 check (pr >= 0),
  platform text not null,
  input_type text not null,
  role text not null default 'Any',
  languages text[] not null default array['English']::text[],
  notes text,
  discord_username text,
  duration_hours integer check (duration_hours between 1 and 72),
  expires_at timestamptz,
  status text not null default 'open' check (status in ('open','closed','filled')),
  created_at timestamptz not null default now()
);

create table if not exists public.join_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.team_listings(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  message text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  unique(listing_id, requester_id)
);

create index if not exists listings_search_idx on public.team_listings(region, tournament, status, pr);
create index if not exists listings_created_idx on public.team_listings(created_at desc);
create index if not exists listings_expires_at_idx on public.team_listings(expires_at);

-- Keep existing installations in sync with the current application fields.
alter table public.profiles add column if not exists discord_username text;
alter table public.team_listings add column if not exists discord_username text;
alter table public.team_listings add column if not exists duration_hours integer check (duration_hours between 1 and 72);
alter table public.team_listings add column if not exists expires_at timestamptz;

alter table public.profiles enable row level security;
alter table public.team_listings enable row level security;
alter table public.join_requests enable row level security;

create policy "Profiles are viewable by everyone" on public.profiles for select using (true);
create policy "Users can create own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "Open listings are public" on public.team_listings for select using (status = 'open' or auth.uid() = owner_id);
create policy "Users can create own listings" on public.team_listings for insert with check (auth.uid() = owner_id);
create policy "Owners can update listings" on public.team_listings for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "Owners can delete listings" on public.team_listings for delete using (auth.uid() = owner_id);

create policy "Requester and listing owner can view requests" on public.join_requests
for select using (
  auth.uid() = requester_id or
  exists(select 1 from public.team_listings l where l.id = listing_id and l.owner_id = auth.uid())
);
create policy "Users can request to join as themselves" on public.join_requests
for insert with check (auth.uid() = requester_id);
create policy "Listing owners can update requests" on public.join_requests
for update using (exists(select 1 from public.team_listings l where l.id = listing_id and l.owner_id = auth.uid()))
with check (exists(select 1 from public.team_listings l where l.id = listing_id and l.owner_id = auth.uid()));

-- Create a profile row automatically after sign-up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, epic_name, region, pr, discord_username)
  values (new.id, coalesce(new.raw_user_meta_data->>'epic_name','pending_' || substr(new.id::text,1,8)),
          coalesce(new.raw_user_meta_data->>'region','Europe'),
          coalesce((new.raw_user_meta_data->>'pr')::integer,0),
          nullif(trim(new.raw_user_meta_data->>'discord_username'), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

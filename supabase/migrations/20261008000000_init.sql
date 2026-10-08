-- Bakas: core schema. Prices are written only by the ingest-prices edge function (service role);
-- everything users write is protected by row level security.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create type public.fuel as enum ('benzinas_95', 'dyzelinas', 'snd');

-- ---------------------------------------------------------------- stations & prices
create table public.stations (
  id               text primary key,                 -- md5(company|address), stable across imports
  brand            text not null,
  company          text not null,
  municipality     text,
  address          text not null,
  lat              double precision not null,
  lon              double precision not null,
  promo_local      boolean not null default false,   -- VIADA "Lokali akcija" station
  cash_price_plus  boolean not null default false,   -- Baltic Petroleum CASH PRICE+ station
  updated_at       timestamptz not null default now()
);

create table public.latest_prices (
  station_id    text not null references public.stations on delete cascade,
  fuel          public.fuel not null,
  price         numeric(5,3) not null check (price > 0),
  submitted_at  timestamptz not null,
  primary key (station_id, fuel)
);

create table public.prices (                         -- history: one row per price change
  id            bigint generated always as identity primary key,
  station_id    text not null references public.stations on delete cascade,
  fuel          public.fuel not null,
  price         numeric(5,3) not null,
  submitted_at  timestamptz not null,
  observed_at   timestamptz not null default now()
);
create index prices_station_fuel_time on public.prices (station_id, fuel, submitted_at desc);

create table public.ingest_runs (
  id                 bigint generated always as identity primary key,
  started_at         timestamptz not null default now(),
  finished_at        timestamptz,
  source_updated_at  text,
  stations           int,
  rows               int,
  changed            int,
  alerts_sent        int,
  error              text
);

-- addresses that carry a station flag; ingest matches them to stations
create table public.promo_locations (
  id         bigint generated always as identity primary key,
  network    text not null,
  flag       text not null check (flag in ('promo_local', 'cash_price_plus')),
  name_stem  text not null,      -- first 5 letters of the street or village, lower case
  number     text                -- house number, null for villages
);

-- ---------------------------------------------------------------- discounts (data, not code)
create table public.discount_cards (
  id       text primary key,
  network  text not null,
  name     text not null,
  sort     int not null default 0
);

create table public.discount_rules (
  id            text primary key,
  card_id       text not null references public.discount_cards on delete cascade,
  network       text not null,
  ct            numeric(4,1) not null,
  fuel_ct       jsonb,
  days          int[],
  holidays      boolean not null default false,
  station_flag  text check (station_flag in ('promo_local')),
  exclude_flag  text check (exclude_flag in ('cash_price_plus')),
  valid_until   date,
  verified      boolean not null default true,
  label         text not null,
  source_url    text,
  checked_at    date not null default current_date
);

create table public.holidays (day date primary key);

-- ---------------------------------------------------------------- people
create table public.profiles (
  id          uuid primary key references auth.users on delete cascade,
  name        text not null,
  prefs       jsonb not null default '{}'::jsonb,   -- {fuel, cards[], radius, tank}
  created_at  timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1), 'Vairuotojas'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.favorites (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  station_id  text not null references public.stations on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, station_id)
);

create table public.price_alerts (
  id                bigint generated always as identity primary key,
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  fuel              public.fuel not null,
  max_price         numeric(5,3) not null check (max_price > 0),
  station_id        text references public.stations on delete cascade,   -- null = any station near lat/lon
  lat               double precision,
  lon               double precision,
  radius_km         numeric(5,1),
  active            boolean not null default true,
  last_notified_at  timestamptz,
  created_at        timestamptz not null default now(),
  check (station_id is not null or (lat is not null and lon is not null and radius_km is not null))
);
create index price_alerts_active on public.price_alerts (fuel) where active;

create table public.push_tokens (
  token       text primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  platform    text not null check (platform in ('ios', 'android')),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- comments
create table public.comments (
  id           bigint generated always as identity primary key,
  station_id   text not null references public.stations on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  author_name  text not null,
  body         text not null check (char_length(btrim(body)) between 1 and 280),
  hidden       boolean not null default false,
  created_at   timestamptz not null default now()
);
create index comments_station on public.comments (station_id, created_at desc);

create table public.comment_votes (
  comment_id  bigint not null references public.comments on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  value       smallint not null check (value in (-1, 1)),
  primary key (comment_id, user_id)
);

create table public.comment_reports (
  comment_id  bigint not null references public.comments on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (comment_id, user_id)
);

-- author name comes from the profile, never from the client; max 5 comments per hour
create function public.comments_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.comments where user_id = new.user_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select p.name into new.author_name from public.profiles p where p.id = new.user_id;
  new.author_name := coalesce(new.author_name, 'Vairuotojas');
  new.body := btrim(new.body);
  new.hidden := false;
  return new;
end $$;
create trigger comments_before_insert before insert on public.comments
  for each row execute function public.comments_before_insert();

-- three reports hide a comment for everyone until a moderator looks at it
create function public.comment_reports_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.comment_reports where comment_id = new.comment_id) >= 3 then
    update public.comments set hidden = true where id = new.comment_id;
  end if;
  return new;
end $$;
create trigger comment_reports_after_insert after insert on public.comment_reports
  for each row execute function public.comment_reports_after_insert();

create view public.comment_feed with (security_invoker = true) as
  select c.id, c.station_id, c.user_id, c.author_name, c.body, c.created_at,
         coalesce(sum(v.value) filter (where v.value = 1), 0)::int  as ups,
         coalesce(-sum(v.value) filter (where v.value = -1), 0)::int as downs
  from public.comments c
  left join public.comment_votes v on v.comment_id = c.id
  where not c.hidden
  group by c.id;

-- ---------------------------------------------------------------- functions for the app
create function public.price_history(p_station text, p_fuel public.fuel, p_days int default 30)
returns table (day date, price numeric)
language sql stable set search_path = '' as $$
  select distinct on ((p.submitted_at at time zone 'Europe/Vilnius')::date)
         (p.submitted_at at time zone 'Europe/Vilnius')::date, p.price
  from public.prices p
  where p.station_id = p_station and p.fuel = p_fuel
    and p.submitted_at > now() - make_interval(days => p_days)
  order by (p.submitted_at at time zone 'Europe/Vilnius')::date, p.submitted_at desc;
$$;

-- App Store rule 5.1.1(v): users can delete their account inside the app
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------- row level security
alter table public.stations         enable row level security;
alter table public.latest_prices    enable row level security;
alter table public.prices           enable row level security;
alter table public.ingest_runs      enable row level security;
alter table public.promo_locations  enable row level security;
alter table public.discount_cards   enable row level security;
alter table public.discount_rules   enable row level security;
alter table public.holidays         enable row level security;
alter table public.profiles         enable row level security;
alter table public.favorites        enable row level security;
alter table public.price_alerts     enable row level security;
alter table public.push_tokens      enable row level security;
alter table public.comments         enable row level security;
alter table public.comment_votes    enable row level security;
alter table public.comment_reports  enable row level security;

-- public reference data: read only for everyone
create policy "read stations"       on public.stations       for select to anon, authenticated using (true);
create policy "read latest prices"  on public.latest_prices  for select to anon, authenticated using (true);
create policy "read price history"  on public.prices         for select to anon, authenticated using (true);
create policy "read cards"          on public.discount_cards for select to anon, authenticated using (true);
create policy "read rules"          on public.discount_rules for select to anon, authenticated using (true);
create policy "read holidays"       on public.holidays       for select to anon, authenticated using (true);

-- own rows only
create policy "own profile read"    on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile update"  on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own favorites"       on public.favorites    for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own alerts"          on public.price_alerts for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own push tokens"     on public.push_tokens  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- comments: everyone reads visible ones, signed-in users write and delete their own
create policy "read visible comments" on public.comments for select to anon, authenticated using (not hidden or user_id = (select auth.uid()));
create policy "write own comments"    on public.comments for insert to authenticated with check (user_id = (select auth.uid()));
create policy "delete own comments"   on public.comments for delete to authenticated using (user_id = (select auth.uid()));
create policy "read votes"            on public.comment_votes for select to anon, authenticated using (true);
create policy "own votes"             on public.comment_votes for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own reports read"      on public.comment_reports for select to authenticated using (user_id = (select auth.uid()));
create policy "own reports write"     on public.comment_reports for insert to authenticated with check (user_id = (select auth.uid()));

-- One row per station with all its current prices, so the app downloads the whole map in a single request
-- (about 760 rows) instead of paging through stations and ~2,000 price rows.
create view public.station_feed with (security_invoker = true) as
  select s.id, s.brand, s.company, s.municipality, s.address, s.lat, s.lon, s.promo_local, s.cash_price_plus,
         jsonb_object_agg(lp.fuel, lp.price)        as p,
         jsonb_object_agg(lp.fuel, lp.submitted_at) as t
  from public.stations s
  join public.latest_prices lp on lp.station_id = s.id
  group by s.id;

grant select on public.station_feed to anon, authenticated;

-- Schedule the price import. Times are UTC: Lithuanian 10:00 is 07:00 UTC in summer, 08:00 in winter.
-- Before this does anything, store two secrets once per environment:
--   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1', 'bakas_functions_url');
--   select vault.create_secret('<same value as the CRON_SECRET function secret>', 'bakas_cron_secret');

create function public.trigger_ingest() returns bigint
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'bakas_functions_url') || '/ingest-prices',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'bakas_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000);
$$;
revoke all on function public.trigger_ingest() from public, anon, authenticated;

-- every 15 minutes through the working day (stations that report more often update live)
select cron.schedule('bakas-ingest-workday', '*/15 7-17 * * 1-5', 'select public.trigger_ingest()');
-- every two hours otherwise
select cron.schedule('bakas-ingest-offhours', '5 0-6/2,18-23/2 * * *', 'select public.trigger_ingest()');
select cron.schedule('bakas-ingest-weekend', '5 */2 * * 0,6', 'select public.trigger_ingest()');

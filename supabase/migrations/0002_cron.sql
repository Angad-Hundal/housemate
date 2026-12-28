create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('monthly-costs', '0 * * * *', 'select public.run_recurring()');
select cron.schedule('reminders', '*/15 * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='project_url')
           || '/functions/v1/reminders',
    headers := jsonb_build_object('x-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name='cron_secret')))
$job$);

-- Schedule auto-publishing of due Studio posts.
-- pg_cron + pg_net call the app's publish-due endpoint once per minute.
-- The endpoint finds scheduled posts whose time has passed and runs the
-- publishing engine (auto where credentials are connected, manual handoff
-- elsewhere). Authenticated with the service_role key stored in vault.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Remove any previous version of the job so this migration is idempotent.
do $$
begin
  perform cron.unschedule('studio-publish-due');
exception when others then
  null;
end $$;

select cron.schedule(
  'studio-publish-due',
  '* * * * *',
  $job$
  select
    case
      when exists (
        select 1 from public.studio_posts
        where status = 'scheduled' and schedule_at <= now()
      )
      then net.http_post(
        url := 'https://project--4edfc9b3-0a1e-4a5f-8dae-fca8a512e78b.lovable.app/api/public/hooks/publish-due',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Lovable-Context', 'cron',
          'Authorization', 'Bearer ' || (
            select decrypted_secret from vault.decrypted_secrets
            where name = 'email_queue_service_role_key'
          )
        ),
        body := '{}'::jsonb
      )
      else null
    end;
  $job$
);
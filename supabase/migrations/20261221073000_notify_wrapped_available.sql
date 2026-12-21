-- Notification unique envoyée à tous les abonnés : le Mooscles Wrapped 2026 est disponible.
select net.http_post(
  url := 'https://wjaiofzrzorxtvrulplc.supabase.co/functions/v1/push',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-cron-secret', (select value from private.app_config where key = 'cron_secret')
  ),
  body := jsonb_build_object(
    'action', 'broadcast',
    'title', '🎉 Ton Mooscles Wrapped 2026 est dispo !',
    'body', 'Le challenge est terminé ! Ouvre l''app pour découvrir ton Wrapped perso et le récap du groupe 🐮💪',
    'url', '/'
  ),
  timeout_milliseconds := 30000
);

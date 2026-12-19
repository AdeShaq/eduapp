-- Supabase-specific wiring: realtime streams and Expo push delivery.
-- Kept apart from the core schema because it depends on the hosted
-- `supabase_realtime` publication and the `pg_net` extension.

alter publication supabase_realtime add table public.notifications, public.class_sessions;

create extension if not exists pg_net with schema extensions;

-- Every inbox row is also pushed to the user's devices through the Expo push
-- service. pg_net is asynchronous, so a slow push never blocks the write.
create or replace function public.push_notification()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  messages jsonb;
begin
  select jsonb_agg(jsonb_build_object(
           'to', t.token,
           'title', new.title,
           'body', new.body,
           'sound', 'default',
           'channelId', 'updates',
           'data', new.data || jsonb_build_object('notification_id', new.id, 'kind', new.kind)
         ))
    into messages
  from push_tokens t
  where t.user_id = new.user_id;

  if messages is not null then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := messages,
      headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json')
    );
  end if;
  return new;
end;
$$;

create trigger notifications_push
  after insert on public.notifications
  for each row execute function public.push_notification();

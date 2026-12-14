-- Migration 006: private object storage for photos/documents, scheduled jobs, realtime publication.

create or replace function app.safe_uuid(p text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;
grant execute on function app.safe_uuid(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: one private bucket, objects stored under "<org_id>/..."; access only for members of that org.
-- Files are served through short-lived signed URLs.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 104857600,
        array['image/jpeg','image/png','image/webp','image/heic','video/mp4','video/quicktime','application/pdf'])
on conflict (id) do nothing;

create policy media_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and app.is_member(app.safe_uuid((storage.foldername(name))[1])));
create policy media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and app.is_member(app.safe_uuid((storage.foldername(name))[1]))
              and app.current_role(app.safe_uuid((storage.foldername(name))[1])) <> 'read_only');
create policy media_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and owner_id = auth.uid()::text);
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (owner_id = auth.uid()::text
         or app.has_perm(app.safe_uuid((storage.foldername(name))[1]), 'settings.manage')));

-- ---------------------------------------------------------------------------
-- Scheduled jobs (pg_cron). Guarded so the migration also runs where pg_cron is unavailable.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('spedwood-generate-walks', '*/10 * * * *', 'select app.generate_walks(now(), now() + interval ''48 hours'')');
    perform cron.schedule('spedwood-walk-statuses', '*/5 * * * *', 'select app.update_walk_statuses()');
    perform cron.schedule('spedwood-escalate-issues', '*/15 * * * *', 'select app.escalate_issues()');
  else
    raise notice 'pg_cron not available: schedule app.generate_walks(), app.update_walk_statuses(), app.escalate_issues() externally';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Realtime: dashboard and mobile app subscribe to changes (RLS applies to realtime as well)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.walks, public.walk_point_results, public.issues, public.notifications;
  end if;
end $$;

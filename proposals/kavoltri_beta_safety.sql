-- Kavoltri beta: private concern reports and message integrity.
-- Additive: no customer rows deleted, no billing, no production publishing.
create table if not exists public.kavoltri_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references auth.users(id),
  listing_id uuid references public.listings(id) on delete set null,
  conversation_id uuid references public.kavoltri_conversations(id) on delete set null,
  reason text not null check (reason in ('fraud','unsafe','harassment','misleading','other')),
  details text not null check (length(btrim(details)) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  check (listing_id is null or conversation_id is null)
);
alter table public.kavoltri_reports enable row level security;
revoke all on public.kavoltri_reports from public,anon,authenticated;
grant select on public.kavoltri_reports to authenticated;
grant insert (listing_id,conversation_id,reason,details) on public.kavoltri_reports to authenticated;
grant update (status) on public.kavoltri_reports to authenticated;
create policy "Reporter and admin see report" on public.kavoltri_reports for select to authenticated
 using (reporter_id=(select auth.uid()) or (select public.kavoltri_is_admin()));
create policy "Member submits own report" on public.kavoltri_reports for insert to authenticated
 with check (reporter_id=(select auth.uid()) and status='pending'
 and (listing_id is null or exists(select 1 from public.listings l where l.id=listing_id and l.status in ('published','preview_published')))
 and (conversation_id is null or exists(select 1 from public.kavoltri_conversations c where c.id=conversation_id and (c.owner_id=(select auth.uid()) or c.renter_id=(select auth.uid())))));
create policy "Admin updates report status" on public.kavoltri_reports for update to authenticated
 using ((select public.kavoltri_is_admin())) with check ((select public.kavoltri_is_admin()));
create index if not exists kavoltri_reports_reporter_created_idx on public.kavoltri_reports(reporter_id,created_at desc);
create index if not exists kavoltri_reports_status_created_idx on public.kavoltri_reports(status,created_at desc);
-- Message participants may send new bodies, but must not forge timestamps or edit someone else's message.
-- The existing authorized mark-read RPC is the only update route.
revoke update, delete, insert on public.kavoltri_messages from anon,authenticated;
grant insert (conversation_id,sender_id,body) on public.kavoltri_messages to authenticated;
alter function public.kavoltri_require_listing_zip_on_publish() set search_path='';
alter function public.kavoltri_auto_publish_peer_review() set search_path='';
-- Contact preferences for a listing: signed-in members can see only explicitly selected channels.
create or replace function public.kavoltri_listing_contact(p_listing_id uuid)
returns table(contact_mode text,phone text,email text)
language sql stable security definer set search_path=''
as $$
 select coalesce(c.contact_mode,'messages'),
 case when c.contact_mode in ('phone','both') then c.phone else null end,
 case when c.contact_mode in ('email','both') then c.email else null end
 from public.listings l
 left join public.kavoltri_owner_contact c on c.owner_id=l.owner_id
 where auth.uid() is not null and l.id=p_listing_id and l.status in ('published','preview_published');
$$;
revoke all on function public.kavoltri_listing_contact(uuid) from public,anon;
grant execute on function public.kavoltri_listing_contact(uuid) to authenticated;
-- Bound abuse server-side; callers cannot bypass these limits by using the REST API.
create or replace function public.kavoltri_rate_limit_write()
returns trigger language plpgsql set search_path=''
as $$
declare actor uuid := auth.uid();
begin
 if actor is null then raise exception 'Sign in required'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || TG_TABLE_NAME,0));
 if TG_TABLE_NAME='kavoltri_reports' then
  if (select count(*) from public.kavoltri_reports where reporter_id=actor and created_at>now()-interval '1 hour')>=5 then
   raise exception 'Report limit reached; please try again later';
  end if;
 elsif TG_TABLE_NAME='kavoltri_messages' then
  if (select count(*) from public.kavoltri_messages where sender_id=actor and created_at>now()-interval '1 minute')>=30 then
   raise exception 'Message limit reached; please try again shortly';
  end if;
 end if;
 return new;
end;
$$;
create trigger kavoltri_reports_rate_limit before insert on public.kavoltri_reports for each row execute function public.kavoltri_rate_limit_write();
create trigger kavoltri_messages_rate_limit before insert on public.kavoltri_messages for each row execute function public.kavoltri_rate_limit_write();

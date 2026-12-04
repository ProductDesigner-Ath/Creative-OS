begin;
create table public.creative_os_bookings (
 owner_id uuid not null references auth.users(id) on delete cascade,
 invitee text not null,
 email text not null,
 name text not null,
 starts_at timestamptz,
 cancelled boolean not null default false,
 received_at timestamptz not null default now(),
 primary key(owner_id,invitee)
);
alter table public.creative_os_bookings enable row level security;
revoke all on public.creative_os_bookings from public,anon,authenticated;
grant select on public.creative_os_bookings to authenticated;
grant select,insert,update on public.creative_os_bookings to service_role;
create policy booking_owner on public.creative_os_bookings for select to authenticated using (owner_id=auth.uid());

create function public.record_creative_os_booking(p_owner uuid,p_invitee text,p_email text,p_name text,p_start timestamptz,p_cancel boolean)
returns void language sql set search_path='' as $$
 insert into public.creative_os_bookings(owner_id,invitee,email,name,starts_at,cancelled)
 values(p_owner,p_invitee,lower(trim(p_email)),p_name,p_start,p_cancel)
 on conflict(owner_id,invitee) do update set cancelled=true where excluded.cancelled;
$$;
revoke all on function public.record_creative_os_booking from public,anon,authenticated;
grant execute on function public.record_creative_os_booking to service_role;

create table public.creative_os_reply_holds (
 owner_id uuid not null references auth.users(id) on delete cascade,
 lead_id text not null,
 recorded_at timestamptz not null default now(),
 primary key(owner_id,lead_id)
);
alter table public.creative_os_reply_holds enable row level security;
revoke all on public.creative_os_reply_holds from public,anon,authenticated;
grant select,insert,update on public.creative_os_reply_holds to service_role;

create function public.guard_creative_os_company() returns trigger language plpgsql security definer set search_path='' as $$
declare leads jsonb; target text;
begin
 select document->'leads' into leads from public.creative_os_workspaces where owner_id=new.owner_id for share;
 select lower(regexp_replace(trim(l->>'company'),'[[:space:]]+',' ','g')) into target
 from jsonb_array_elements(leads) l where l->>'id'=new.lead_id;
 if target is null or target='' or exists (
  select 1 from jsonb_array_elements(leads) l
  where lower(regexp_replace(trim(l->>'company'),'[[:space:]]+',' ','g'))=target
  and (l->>'status' in ('Replied','Call booked','Proposal','Won')
   or l->>'emailStage' in ('Replied','Unsubscribed')
   or exists(select 1 from public.creative_os_reply_holds h where h.owner_id=new.owner_id and h.lead_id=l->>'id')
   or exists(select 1 from public.creative_os_bookings b where b.owner_id=new.owner_id and b.email=lower(trim(l->>'email')) and not b.cancelled)
   or exists(select 1 from public.creative_os_send_queue q join public.creative_os_outbox o on o.id=q.outbox_id
      where q.owner_id=new.owner_id and o.owner_id=new.owner_id and o.lead_id=l->>'id' and q.state='replied'))
 ) then raise exception 'company_hold'; end if;
 return new;
end;
$$;
revoke all on function public.guard_creative_os_company from public,anon,authenticated;
create trigger creative_os_company_hold before update of status on public.creative_os_outbox
 for each row when (new.status='sending' and old.status is distinct from new.status)
 execute function public.guard_creative_os_company();
commit;

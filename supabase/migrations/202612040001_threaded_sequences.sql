begin;
alter table public.creative_os_outbox
 add column original_id uuid references public.creative_os_outbox(id),
 add column sequence_day integer check(sequence_day in (3,7,15)),
 add column initial_at timestamptz,
 add constraint complete_sequence check(
  (original_id is null and sequence_day is null and initial_at is null) or
  (original_id is not null and sequence_day is not null and initial_at is not null)),
 add constraint unique_sequence_step unique(original_id,sequence_day);

create function public.enrol_creative_os_sequence(p_owner uuid,p_id uuid,p_zone text,p_items jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare r public.creative_os_outbox; item jsonb; slot timestamptz; d integer; cap integer; local_slot timestamp;
begin
 select * into r from public.creative_os_outbox where owner_id=p_owner and id=p_id and status='sent'
  and original_id is null and provider_id is not null and attempted_at is not null for update;
 if not found or jsonb_array_length(p_items) is distinct from 3 then raise exception 'sequence_changed'; end if;
 if not exists(select 1 from pg_timezone_names where name=p_zone) then raise exception 'invalid_timezone'; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.mailbox,0));
 select daily_limit into cap from public.creative_os_mailbox_settings where owner_id=p_owner and mailbox=r.mailbox and enabled;
 if not found then raise exception 'mailbox_paused'; end if;
 if exists(select 1 from public.creative_os_outbox where owner_id=p_owner and recipient=r.recipient and id<>r.id and (attempted_at is not null or original_id is not null)) then raise exception 'sequence_changed'; end if;
 if exists(select 1 from public.creative_os_suppressions where owner_id=p_owner and email=r.recipient) then raise exception 'recipient_suppressed'; end if;
 for item in select value from jsonb_array_elements(p_items) loop
  d=(item->>'day')::int;
  slot=(item->>'at')::timestamptz;
  local_slot=slot at time zone p_zone;
  if slot<now()+interval '2 minutes' or slot<r.attempted_at+d*interval '24 hours' or slot>=r.attempted_at+(d+4)*interval '24 hours' then raise exception 'invalid_schedule'; end if;
  if extract(isodow from local_slot)>5 or local_slot::time<time '09:00' or local_slot::time>=time '17:00' then raise exception 'outside_window'; end if;
  if exists(select 1 from public.creative_os_send_queue q join public.creative_os_outbox o on o.id=q.outbox_id where o.mailbox=r.mailbox and q.state in ('scheduled','processing') and abs(extract(epoch from q.scheduled_at-slot))<1800) then raise exception 'schedule_spacing'; end if;
  if (select count(*) from public.creative_os_send_queue q join public.creative_os_outbox o on o.id=q.outbox_id where o.mailbox=r.mailbox and q.state in ('scheduled','processing','sent') and (q.scheduled_at at time zone p_zone)::date=local_slot::date)>=cap then raise exception 'schedule_limit'; end if;
  insert into public.creative_os_outbox(id,owner_id,lead_id,mailbox,recipient,subject,source_body,body,fingerprint,unsubscribe_hash,original_id,sequence_day,initial_at)
   values((item->>'id')::uuid,p_owner,r.lead_id,r.mailbox,r.recipient,r.subject,item->>'source',item->>'body',r.id::text||'-'||d,item->>'hash',r.id,d,r.attempted_at);
  insert into public.creative_os_send_queue(outbox_id,owner_id,scheduled_at,timezone) values((item->>'id')::uuid,p_owner,slot,p_zone);
 end loop;
end;
$$;

create function public.claim_creative_os_followup(p_owner uuid,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.creative_os_outbox; q public.creative_os_send_queue; cap integer; l jsonb; local_now timestamp;
begin
 select * into q from public.creative_os_send_queue where owner_id=p_owner and outbox_id=p_id for update;
 if not found or q.state<>'scheduled' then raise exception 'already_attempted'; end if;
 select * into r from public.creative_os_outbox where owner_id=p_owner and id=p_id and original_id is not null and status='reviewed' for update;
 if not found then raise exception 'sequence_changed'; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.mailbox,0));
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text||r.recipient,1));
 if q.scheduled_at>now() or q.scheduled_at<now()-interval '15 minutes' then raise exception 'schedule_missed'; end if;
 if q.checked_at is null or q.checked_at<now()-interval '2 minutes' or q.checked_at<q.approved_at then raise exception 'reply_check_required'; end if;
 local_now=now() at time zone q.timezone;
 if extract(isodow from local_now)>5 or local_now::time<time '09:00' or local_now::time>=time '17:00' then raise exception 'outside_window'; end if;
 select daily_limit into cap from public.creative_os_mailbox_settings where owner_id=p_owner and mailbox=r.mailbox and enabled for update;
 if not found then raise exception 'mailbox_paused'; end if;
 if (select count(*) from public.creative_os_outbox where mailbox=r.mailbox and attempted_at>now()-interval '24 hours')>=cap then raise exception 'daily_limit'; end if;
 if exists(select 1 from public.creative_os_outbox where mailbox=r.mailbox and attempted_at>now()-interval '30 minutes') then raise exception 'spacing_limit'; end if;
 if not exists(select 1 from public.creative_os_gmail_connections where owner_id=p_owner and email=r.mailbox and scopes @> array['https://www.googleapis.com/auth/gmail.readonly','https://www.googleapis.com/auth/gmail.send']) then raise exception 'mailbox_disconnected'; end if;
 if exists(select 1 from public.creative_os_suppressions where owner_id=p_owner and email=r.recipient) then raise exception 'recipient_suppressed'; end if;
 select value into l from public.creative_os_workspaces w cross join lateral jsonb_array_elements(w.document->'leads') where w.owner_id=p_owner and value->>'id'=r.lead_id for share of w;
 if l is null or lower(trim(l->>'email')) is distinct from r.recipient or l->>'sequencePaused'='true' or l->>'status' in ('Lost','Skipped','Won') or l->>'emailStage' in ('Bounced','Unsubscribed','Replied') then raise exception 'company_hold'; end if;
 if (select count(*) from public.creative_os_outbox where original_id=r.original_id and sequence_day<r.sequence_day and status='sent')<>(case r.sequence_day when 3 then 0 when 7 then 1 else 2 end) then raise exception 'sequence_changed'; end if;
 if exists(select 1 from public.creative_os_outbox where owner_id=p_owner and recipient=r.recipient and attempted_at is not null and id<>r.original_id and (original_id is distinct from r.original_id or status<>'sent')) then raise exception 'sequence_changed'; end if;
 update public.creative_os_outbox set status='sending',attempted_at=now() where id=r.id returning * into r;
 update public.creative_os_send_queue set state='processing',updated_at=now() where outbox_id=p_id;
 return to_jsonb(r);
end;
$$;
revoke all on function public.enrol_creative_os_sequence,public.claim_creative_os_followup from public,anon,authenticated;
grant execute on function public.enrol_creative_os_sequence,public.claim_creative_os_followup to service_role;
commit;

begin;
alter table public.creative_os_outbox add column inbox_checked_at timestamptz;
create function public.next_creative_os_reply_check()
returns jsonb language sql security definer set search_path='' as $$
 with candidate as (
  select o.id from public.creative_os_outbox o
  join public.creative_os_gmail_connections g on g.owner_id=o.owner_id and g.email=o.mailbox
  where o.original_id is null and o.status='sent' and o.attempted_at>now()-interval '30 days'
   and 'https://www.googleapis.com/auth/gmail.readonly'=any(g.scopes)
   and (o.inbox_checked_at is null or o.inbox_checked_at<now()-interval '15 minutes')
   and not exists(select 1 from public.creative_os_reply_holds h where h.owner_id=o.owner_id and h.lead_id=o.lead_id)
   and not exists(select 1 from public.creative_os_suppressions s where s.owner_id=o.owner_id and s.email=o.recipient)
  order by o.inbox_checked_at nulls first,o.attempted_at limit 1 for update of o skip locked
 )
 update public.creative_os_outbox o set inbox_checked_at=now() from candidate where o.id=candidate.id returning to_jsonb(o);
$$;
revoke all on function public.next_creative_os_reply_check from public,anon,authenticated;
grant execute on function public.next_creative_os_reply_check to service_role;
commit;

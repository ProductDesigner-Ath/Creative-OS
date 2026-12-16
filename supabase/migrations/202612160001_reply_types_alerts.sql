-- Reply types and alerts for the lead-to-meeting pipeline.
-- Apply after 202612130001_launch_signals.sql. Adds columns and one table; no existing rows change.
begin;

-- Each reply hold now records what the reply said and how it was sorted.
alter table public.creative_os_reply_holds
 add column category text check (category in ('interested','proposal','not_now','wrong_person','declined','opt_out','out_of_office','unclear')),
 add column snippet text not null default '' check (length(snippet) <= 500),
 add column classified_by text check (classified_by in ('claude','rules','owner')),
 add column replied_at timestamptz,
 add column corrected_at timestamptz;
grant select on public.creative_os_reply_holds to authenticated;
create policy reply_hold_owner on public.creative_os_reply_holds for select to authenticated using (owner_id=auth.uid());

-- In-app alerts: bookings, replies and mailbox warnings. Only the server writes them.
create table public.creative_os_alerts (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check (kind in ('booking','booking_cancelled','reply','mailbox')),
 lead_id text,
 email text check (email is null or email = lower(email)),
 title text not null check (length(title) between 1 and 200),
 body text not null default '' check (length(body) <= 1000),
 created_at timestamptz not null default now(),
 read_at timestamptz
);
create index creative_os_alerts_owner on public.creative_os_alerts(owner_id, created_at desc);
alter table public.creative_os_alerts enable row level security;
revoke all on public.creative_os_alerts from public,anon,authenticated;
grant select on public.creative_os_alerts to authenticated;
grant select,insert,update on public.creative_os_alerts to service_role;
create policy alert_owner on public.creative_os_alerts for select to authenticated using (owner_id=auth.uid());
commit;

-- Follow-ups without per-item review: when the worker last tried to enrol a sent first email.
begin;
alter table public.creative_os_outbox add column auto_enrol_at timestamptz;
commit;

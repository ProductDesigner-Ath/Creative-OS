-- Daily top picks: one Claude screening verdict per owner and prospect company.
-- Apply after 202612110002_lead_sources.sql. Creates one new server-only table; existing data is untouched.
begin;

create table public.creative_os_prospect_screens (
 owner_id uuid not null references auth.users(id) on delete cascade,
 company_key text not null check (length(company_key) between 1 and 200),
 verdict text not null check (verdict in ('pick','maybe','skip')),
 fit integer not null check (fit between 0 and 100),
 reason text not null default '' check (length(reason) <= 300),
 evidence_at timestamptz not null,
 screened_at timestamptz not null default now(),
 primary key (owner_id, company_key)
);

alter table public.creative_os_prospect_screens enable row level security;
revoke all on public.creative_os_prospect_screens from public, anon, authenticated;
grant select, insert, update, delete on public.creative_os_prospect_screens to service_role;

commit;

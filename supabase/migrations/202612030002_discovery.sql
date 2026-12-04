begin;
create table public.creative_os_discovery (
 owner_id uuid not null references auth.users(id) on delete cascade,
 market text not null check(market in ('USA','UK','UAE','EU')),
 page integer not null default 0,
 enabled boolean not null default false,
 checked_at timestamptz,
 retry_after timestamptz not null default '1970-01-01T00:00:00Z',
 results jsonb not null default '[]',
 primary key(owner_id,market)
);
alter table public.creative_os_discovery enable row level security;
revoke all on public.creative_os_discovery from public,anon,authenticated;
grant select on public.creative_os_discovery to authenticated;
grant select,insert,update on public.creative_os_discovery to service_role;
create policy discovery_owner on public.creative_os_discovery for select to authenticated using (owner_id=auth.uid());
commit;

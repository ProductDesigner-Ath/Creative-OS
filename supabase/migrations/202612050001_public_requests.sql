begin;
create table if not exists public.creative_os_public_requests(
 id boolean primary key default true check(id),
 scanned_at timestamptz not null default now(),
 feed jsonb not null
);
alter table public.creative_os_public_requests enable row level security;
revoke all on public.creative_os_public_requests from public,anon,authenticated;
grant select,insert,update on public.creative_os_public_requests to service_role;
commit;

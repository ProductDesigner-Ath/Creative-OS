begin;
-- AI requests waiting for the owner's subscription helper (services/ai-helper). Rows are deleted once read.
create table public.creative_os_ai_jobs (
 id uuid primary key default gen_random_uuid(),
 status text not null default 'queued' check(status in ('queued','running','done','failed')),
 request jsonb not null, result jsonb, error text,
 created_at timestamptz not null default now(), claimed_at timestamptz
);
create index creative_os_ai_jobs_queued on public.creative_os_ai_jobs(created_at) where status='queued';
alter table public.creative_os_ai_jobs enable row level security;
revoke all on public.creative_os_ai_jobs from public,anon,authenticated;
grant select,insert,update,delete on public.creative_os_ai_jobs to service_role;
create function public.claim_creative_os_ai_job() returns setof public.creative_os_ai_jobs
language sql security definer set search_path='' as $$
 update public.creative_os_ai_jobs set status='running',claimed_at=now()
 where id=(select id from public.creative_os_ai_jobs where status='queued' and created_at>now()-interval '3 minutes' order by created_at limit 1 for update skip locked)
 returning *;
$$;
revoke all on function public.claim_creative_os_ai_job() from public,anon,authenticated;
grant execute on function public.claim_creative_os_ai_job() to service_role;
commit;
notify pgrst,'reload schema';

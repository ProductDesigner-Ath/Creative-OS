-- Lead pipeline: discovered signals, prospect review decisions, companies and contacts.
-- Apply after 202612050001_public_requests.sql. Creates new tables only; no existing data is changed.
begin;

-- One row per public source item (job posting, public request, tender), shared by all owners.
create table public.creative_os_signals (
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('hiring','request','tender')),
 platform text not null check (length(platform) between 1 and 60),
 url text not null unique check (url ~ '^https://' and length(url) <= 2000),
 company text not null check (length(company) between 1 and 200),
 company_key text not null check (length(company_key) between 1 and 200),
 title text not null default '' check (length(title) <= 500),
 excerpt text not null default '' check (length(excerpt) <= 2000),
 service text not null default '' check (length(service) <= 80),
 location text not null default '' check (length(location) <= 200),
 score integer not null default 0 check (score between 0 and 100),
 reasons text not null default '' check (length(reasons) <= 500),
 published_at timestamptz,
 deadline date,
 first_seen timestamptz not null default now(),
 last_seen timestamptz not null default now()
);
create index creative_os_signals_company on public.creative_os_signals(company_key);
create index creative_os_signals_seen on public.creative_os_signals(last_seen desc);

-- One row per scheduled or manual discovery run.
create table public.creative_os_discovery_runs (
 id bigint generated always as identity primary key,
 started_at timestamptz not null default now(),
 trigger text not null check (trigger in ('scheduled','manual')),
 found integer not null default 0 check (found >= 0),
 new_signals integer not null default 0 check (new_signals >= 0),
 sources jsonb not null default '{}'::jsonb,
 errors jsonb not null default '[]'::jsonb
);

-- An owner's decision about a discovered company. Signals first seen after a dismissal resurface.
create table public.creative_os_prospect_reviews (
 owner_id uuid not null references auth.users(id) on delete cascade,
 company_key text not null check (length(company_key) between 1 and 200),
 decision text not null check (decision in ('accepted','dismissed','snoozed')),
 reason text not null default '' check (length(reason) <= 300),
 snoozed_until timestamptz,
 decided_at timestamptz not null default now(),
 primary key (owner_id, company_key),
 check (decision <> 'snoozed' or snoozed_until is not null)
);

create table public.creative_os_companies (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (length(name) between 1 and 200),
 company_key text not null check (length(company_key) between 1 and 200),
 domain text not null default '' check (domain = '' or domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
 source text not null default 'manual' check (length(source) <= 80),
 notes text not null default '' check (length(notes) <= 4000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (owner_id, company_key)
);

create table public.creative_os_contacts (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 company_id uuid not null references public.creative_os_companies(id) on delete cascade,
 name text not null default '' check (length(name) <= 200),
 role text not null default '' check (length(role) <= 200),
 email text check (email is null or (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$')),
 email_status text not null default 'unverified' check (email_status in ('unverified','verified','risky')),
 linkedin text not null default '' check (linkedin = '' or linkedin ~ '^https://'),
 source text not null default 'manual' check (length(source) <= 80),
 source_url text not null default '' check (source_url = '' or source_url ~ '^https://'),
 confidence integer check (confidence between 0 and 100),
 created_at timestamptz not null default now(),
 check (name <> '' or email is not null),
 unique (owner_id, email)
);
create index creative_os_contacts_company on public.creative_os_contacts(company_id);

-- Contacts must belong to a company of the same owner.
create function public.creative_os_contact_owner() returns trigger language plpgsql set search_path = public as $$
begin
 if not exists (select 1 from public.creative_os_companies c where c.id = new.company_id and c.owner_id = new.owner_id) then
  raise exception 'contact_company_owner';
 end if;
 return new;
end $$;
create trigger creative_os_contact_owner before insert or update on public.creative_os_contacts
 for each row execute function public.creative_os_contact_owner();

-- Accept a company atomically: record the decision and create or reuse the company row.
create function public.accept_creative_os_prospect(p_owner uuid, p_key text, p_name text, p_domain text, p_source text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
 insert into public.creative_os_companies(owner_id, company_key, name, domain, source)
 values (p_owner, p_key, p_name, coalesce(p_domain, ''), coalesce(p_source, 'discovery'))
 on conflict (owner_id, company_key) do update set updated_at = now()
 returning id into v_id;
 insert into public.creative_os_prospect_reviews(owner_id, company_key, decision)
 values (p_owner, p_key, 'accepted')
 on conflict (owner_id, company_key) do update set decision = 'accepted', reason = '', snoozed_until = null, decided_at = now();
 return v_id;
end $$;

do $$ declare t text; begin
 foreach t in array array['creative_os_signals','creative_os_discovery_runs','creative_os_prospect_reviews','creative_os_companies','creative_os_contacts'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public, anon, authenticated', t);
  execute format('grant select, insert, update, delete on public.%I to service_role', t);
 end loop;
end $$;
grant usage on sequence public.creative_os_discovery_runs_id_seq to service_role;
revoke all on function public.accept_creative_os_prospect(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.accept_creative_os_prospect(uuid, text, text, text, text) to service_role;
revoke all on function public.creative_os_contact_owner() from public, anon, authenticated;

commit;

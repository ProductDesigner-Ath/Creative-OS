-- Lead sources: funding signals, the Project or Subscription offer tag, and people named in filings.
-- Apply after 202612110001_lead_pipeline.sql. Adds columns with defaults; existing rows are kept.
begin;

alter table public.creative_os_signals drop constraint creative_os_signals_kind_check;
alter table public.creative_os_signals add constraint creative_os_signals_kind_check
 check (kind in ('hiring','request','tender','funding'));
alter table public.creative_os_signals
 add column offer text not null default 'subscription' check (offer in ('project','subscription')),
 add column people jsonb not null default '[]'::jsonb check (jsonb_typeof(people) = 'array' and jsonb_array_length(people) <= 5);

update public.creative_os_signals set offer = 'project' where kind in ('request','tender');

commit;

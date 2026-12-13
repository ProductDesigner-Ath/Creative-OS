-- Startup launch signals (Show HN). Apply after 202612120001_prospect_screens.sql. Widens one check; no data changes.
begin;
alter table public.creative_os_signals drop constraint creative_os_signals_kind_check;
alter table public.creative_os_signals add constraint creative_os_signals_kind_check
 check (kind in ('hiring','request','tender','funding','launch'));
commit;

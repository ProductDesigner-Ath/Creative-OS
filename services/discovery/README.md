# Satavue lead discovery V1

Run `node services/discovery/engine.mjs` from the repository root with Node 24. Test with `node --test services/discovery/engine.test.mjs`. Each run writes a new private JSON snapshot in runs/ and exits nonzero on partial failure. Inspect errors before comparing runs. Delete local snapshots when no longer needed.

## Decisions from the discovery discussion

Keep incremental spend at zero until the first client. Prioritize public business emails over phones. No credentials, account pooling, paid fallback or sending. Aim for a $3,000 paid pilot followed by $6,000–8,000 monthly depending on scope. Never infer budget or savings from vacancies.

Start with funded startups, SaaS and agency partners needing recurring product, web, brand, video or motion work. Prefer direct requests and external contracts. A vacancy alone merits research only. Four fixed boards exercise two integrations, with no claim of market coverage. Matching is heuristic. Published addresses may be unrelated and require manual context review.

## Next milestones

1. Expand the board registry and discover new companies through permitted public requests, directories and referrals. Respect platform contact restrictions.
2. Resolve domains, group reposts across runs, track closed roles and retain source timestamps. Review 20 distinct companies against original evidence.
3. Identify two relevant people where possible through company pages. Record role, professional address, provenance, verification and suppression status. Never treat a guessed address as verified.
4. Add retry and catch-up, then run at 08:00 and 20:00 India time. Integrate reviewed opportunities into Lead Desk with company-level outreach coordination. Track qualified prospects, meetings and conversions per source. Defer UI, phone enrichment and paid providers.

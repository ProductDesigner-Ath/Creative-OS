# Satavue lead discovery V1

Run `sh services/discovery/run.sh` from the repository root with Node 24. Test with `node --test services/discovery/engine.test.mjs`. Each run writes a new private JSON snapshot in runs/ and exits nonzero on partial failure. Inspect errors before comparing runs. Delete local snapshots when no longer needed.

## Decisions from the discovery discussion

Keep incremental spend at zero until the first client. Prioritize public business emails over phones. No credentials, account pooling, paid fallback or sending. Aim for a $3,000 paid pilot followed by $6,000–8,000 monthly depending on scope. Never infer budget or savings from vacancies.

Start with funded startups, SaaS and agency partners needing recurring product, web, brand, video or motion work. Prefer direct requests and external contracts. A vacancy alone merits research only. Five fixed boards exercise three integrations, with no claim of market coverage. Matching is heuristic. Published addresses may be unrelated and require manual context review.

## Next milestones

1. Expand the board registry and discover new companies through permitted public requests, directories and referrals. Respect platform contact restrictions.
2. Resolve domains, group reposts across runs, track closed roles and retain source timestamps. Review 20 distinct companies against original evidence.
3. Identify two relevant people where possible through company pages. Record role, professional address, provenance, verification and suppression status. Never treat a guessed address as verified.
4. Add retry and catch-up, then run at 08:00 and 20:00 India time. Integrate reviewed opportunities into Lead Desk with company-level outreach coordination. Track qualified prospects, meetings and conversions per source. Defer UI, phone enrichment and paid providers.

## Lever review

Reference https://github.com/lever/postings-api/tree/f61aac5831a193bc66e1183c3ad102739dfd9f56 for public GET pagination and field semantics. No upstream files, dependencies, application forms or workflows imported. The sample declares BSD in its Node manifest. It directly interpolates remote fields into HTML and uses legacy express and request versions. Avoid serving that example.

Static checks covered tracked files for suspicious patterns, image format identification and review of the example server and manifest. No third-party code executed. This is not a full vulnerability audit. The wrapper clears inherited environment variables and limits Node filesystem permissions to collector code and local results. Network destinations are fixed in code and redirects refused. Node permissions are defense in depth, not isolation for untrusted code. No Gmail integration. Do not grant this collector mailbox credentials.

## Market snapshot
The registry now checks 50 boards in groups of five. After a clean run, use `node services/discovery/snapshot.mjs services/discovery/runs/<timestamp>.json` and review the generated public fields before building. Discover displays a dated snapshot, not a live feed. No emails are bundled. Search by role or location, inspect the original and select Add for research. A known company is disabled. Recheck geographic requirements, especially Velir's application question, before outreach. A source error blocks snapshot replacement.

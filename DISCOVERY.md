# Standing discovery requirements

Since 11 Dec 2026, lead work goes through pull requests to main that Ath reviews before release (codex/lead-generation was merged into that work). Satavue prioritizes direct requests and recurring design partnerships over vacancies. Pilot $3,000, then $6,000–8,000 subject to scope. Do not promise savings. No additional subscriptions, wiki sources, Gmail credentials or automated outreach. Keep personal data and secrets out of git. Review dependencies before introducing them.

Run in the cloud near 08:00 and 20:00 India time without the Mac or browser. Show source links, eligibility, submission instructions, multiple verified professional contacts where available, countdowns, rejected results and run history. Do not infer purchasing intent from jobs. Keep unreviewed results separate from outreach. Preserve prior evidence on failure. Test live sources and dashboard, document limitations and verify activation before claiming success.

Prospects live in `creative_os_signals` and wait in the review queue (`/api/leads/prospects`) until accepted, dismissed or snoozed. Only accepted companies reach Lead desk. Contacts are stored per company with provenance and verification status.

Sources also include funding rounds (news feeds and SEC Form D), the HN freelancer thread and government tenders (UK, EU, US). Each prospect is tagged Project or Subscription. Funding and hiring are research signals, never proof of purchasing intent.

Never delete existing leads. New work adds tables and columns only; leads already in the workspace stay as they are (Ath, 11 December 2026).

Contacts come first from the company's own site: the homepage and up to five of its team, about and contact pages. Named people with a current title (owners and founders first, two at most), their published addresses, and the company's address pattern learned from those addresses. An address built from the pattern is stored with source "Company website · guessed …" and shows as Verification "Guess"; it is never sent to until it is verified or replaced. Hunter is asked only when the site gives no address. The homepage also notes the agency credited in the footer, a self-declared accelerator or raise, and a hosted careers board.

Before an email can be approved, a fixed check (`apps/outreach/lib/send-gate.mjs`) refuses placeholders, spam or savings wording, fake "Re:" subjects, more than 200 words or 3 links, links, addresses or phone numbers that are not ours, payment requests and guessed addresses. Reply review suppresses opt-outs and complaints at once. `GET /api/leads/prospects?must=funding,verdict:pick&not=offer:project&min=60` filters the review queue and returns the match count. These ideas follow Sellbird (AGPL-3.0); no Sellbird code was copied.

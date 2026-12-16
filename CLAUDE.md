# Claude Code notes

Creative OS is one app for a design studio's whole client cycle: find leads, review and nurture them, send and follow up on email, book meetings, then run the project. A second, older track drives Adobe After Effects through a local bridge.

## Start of session

1. Read `AGENTS.md`: the user's standing rules (keep After Effects changes visible, never auto-undo, log every step).
2. Find files in `INDEX.md` instead of listing folders. If you add, move or delete files, run `npm run index`; `npm run index:check` says if it is stale.
3. For code questions, ask graphify first (see below), then read only the lines it points to.
4. Read the one doc your task needs: UI → `DESIGN.md`, lead generation → `DISCOVERY.md`, After Effects → `services/local-bridge/README.md`, hosting → `apps/outreach/DEPLOYMENT.md`.
5. `DEVELOPMENT-LOG.md` is ~900 lines, oldest first. Read only its end (`tail -n 80 DEVELOPMENT-LOG.md`) and append your entry there.
6. Before you finish: run the tests for what you touched (table below), refresh `INDEX.md` if files changed, and add the log entry.

## Project map

| Folder | What it is |
|---|---|
| `apps/outreach/` | The main web app (React 19 + Vite + shadcn/ui, Supabase, deployed on Vercel). Leads, email, meetings, projects. |
| `apps/outreach/src/` | Screens. `main.jsx` → `Workspace.jsx` (sign-in, Supabase data) → `App.jsx` (shell, nav, view switch). One file per screen. |
| `apps/outreach/src/components/ui/` | shadcn/ui primitives. Reuse these; see `apps/outreach/COMPONENTS.md`. |
| `apps/outreach/lib/` | Server and shared logic: lead sources, screening, drafting, Gmail, sending queue, assistant. |
| `apps/outreach/api/` | Vercel functions. Each `[action].js` is a one-line wrapper around a `create…Handler` in `lib/`. |
| `apps/outreach/tests/` | App tests (`node --test`). |
| `supabase/migrations/` | Database schema, one dated SQL file per change. `supabase/setup/` holds schedulers (pg_cron). |
| `services/discovery/` | Job-board and tender scans that feed the lead pipeline (`run.sh`). |
| `services/local-bridge/` | Authenticated loopback bridge to After Effects. |
| `services/mcp-server/`, `services/scene-recipe/` | MCP wrapper and scene recipes over the bridge. |
| `adapters/after-effects/` | ExtendScript run inside After Effects. |
| `packages/protocol/` | Bridge protocol and allowlisted commands. |
| `ae-spike/`, `examples/`, `recipes/` | Original G0 spike and bridge demos. Historic; do not run `ae-spike/run.mjs --verify-undo`. |
| `tests/` | Root tests (`npm test`). |

## Where to look

| To change… | Start in |
|---|---|
| Navigation, which screen shows, overview cards | `apps/outreach/src/App.jsx`, `OverviewCards.jsx` |
| Sign-in, loading and saving workspace data | `apps/outreach/src/Workspace.jsx`, `src/cloud.mjs` |
| Discover screen (market, public requests, research) | `src/Discover.jsx`, `Market.jsx`, `PublicRequests.jsx`, `CloudResearch.jsx`, `Timeline.jsx` |
| Lead desk table, board, lead side sheet | `src/Pipeline.jsx`, `Research.jsx`; logic in `lib/pipeline.mjs`, `lib/leads-server.mjs` |
| Where prospects come from | `lib/prospects.mjs` (review queue), `boards.mjs`, `launches.mjs`, `yc.mjs`, `funding.mjs`, `public-posts.mjs`, `public-tenders.mjs`, `tender-source.mjs` |
| Daily top picks and prospect screening | `lib/screening.mjs`, `lib/signals.mjs`, `lib/site-signals.mjs` |
| Contact finding and email checks | `lib/prepare.mjs`, `lib/hunter.mjs`, `lib/email-checks.mjs` |
| Drafts, sequences, follow-ups | `src/Sequences.jsx`, `SequencePlan.jsx`; `lib/draft-generator.mjs`, `claude-drafts.mjs`, `sequences.mjs`, `followups.mjs` |
| Sending, the queue, send-one desk | `src/SendDesk.jsx`, `OutreachQueue.jsx`; `lib/outreach-server.mjs`, `lib/queue-server.mjs` |
| Warm-up and mailboxes | `src/Warmup.jsx`, `Mailboxes.jsx`; `lib/warmup.mjs`, `warmup-review.mjs`, `internal-checks.mjs` |
| Gmail connection and replies | `lib/gmail-server.mjs`, `lib/intelligence.mjs` |
| Meetings and booking (Cal.com, Calendly) | `src/Bookings.jsx`; `api/calcom.js`, `api/calendly.js` |
| Results and performance | `src/Performance.jsx`; `lib/results.mjs` |
| Assistant and AI provider settings | `src/Assistant.jsx`, `AIConnections.jsx`; `lib/assistant-server.mjs`, `ai-connections.mjs` |
| App bridges screen | `src/AppBridges.jsx` |
| Styles and design tokens | `DESIGN.md`, `apps/outreach/style.css`, `src/*.css` |
| Database tables | `supabase/migrations/` (newest file last) |
| Local dev server | `apps/outreach/server.mjs`, `lib/http-server.mjs` |
| After Effects commands | `packages/protocol/index.mjs`, `services/local-bridge/dispatch.mjs`, `adapters/after-effects/command.jsx` |

Tests: `npm test` (root suite), `node --test apps/outreach/tests/<name>.test.mjs` for one app area, `npm run outreach:build` to check the UI compiles.

## Heavy and private files

`.claude/settings.json` denies reads of `node_modules/`, the built `apps/outreach/dist/`, `package-lock.json`, the 11k-line disposable-domain list, After Effects media and projects, `.local/` tokens and `.env` files. Do not work around these: the lockfile and domain list are data, and `.local/` and `.env` hold credentials. `apps/outreach/src/market.json` (~840 lines) is data too; search it rather than reading it whole.

## Ponytail (smallest complete change)

`.claude/skills/ponytail/` is on for coding work: reuse what the codebase already has, write the least new code that fully solves the task, and end with one line on what was skipped. Say "stop ponytail" to turn it off.

## graphify (local code graph)

A SessionStart hook installs graphify 0.9.129 and builds `graphify-out/` from the code with tree-sitter. It runs offline: no LLM, no API key, and `GRAPHIFY_BACKEND=none` keeps every LLM backend off. `graphify-out/` is gitignored.

- For a codebase question, query the graph before grepping or opening source files:
  - `graphify def NAME`, `graphify callers NAME` (add `--depth 3` for callers of callers), `graphify callees NAME`
  - `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, `graphify outline FILE`
  - `graphify query "<question>"` for how a feature spans files; `graphify path "<A>" "<B>"`, `graphify explain "<concept>"`
- Then read only the lines these commands point to.
- After changing code, run `graphify update .` to refresh the graph.
- Do not run the full `/graphify` pipeline, `graphify extract`, `graphify label`, `graphify add <url>`, or any `--backend`: those send content to an LLM or fetch from the web. Docs, PDF and image ingestion stays off.

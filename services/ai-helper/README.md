# Creative OS helper: use your own Claude or ChatGPT plan

Creative OS can run its AI (assistant chats, lead drafts, research, warm-up drafts and prospect screening) on your own Claude or ChatGPT subscription instead of API keys. The hosted app hands each request to this helper, which runs on your computer and answers it with **Claude Code** (your Claude plan) or **Codex** (your ChatGPT plan), signed in to your own account. AI requests pause while the helper is off; Creative OS then says the helper is not running.

The hosted app can't do this by itself: Claude's engine is about 300 MB and Vercel functions are limited to 250 MB, and OpenAI only lets hosted apps use a ChatGPT plan after joining its waitlist. Running the official tools on your own computer is allowed by both.

## One-time setup

1. **Install and sign in** (only the ones you want):
   - Claude: install Claude Code (`npm install -g @anthropic-ai/claude-code`), run `claude`, and sign in with your Claude account.
   - ChatGPT: install Codex (`npm install -g @openai/codex`) and run `codex login` with your ChatGPT account.
2. **Apply the migration** `supabase/migrations/202612160001_ai_helper_jobs.sql` in Supabase.
3. **On Vercel**, add two environment variables and redeploy:
   - `AI_HELPER_TOKEN`: a long random secret, for example the output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - `AI_SUBSCRIPTION_OWNER`: your Creative OS user id (Supabase, Authentication, Users). Only this account can use your plan, because a personal plan must not serve other people.
4. **On your computer**, create `.env.ai-helper` in the repository folder (it is gitignored):
   ```
   CREATIVE_OS_URL=https://your-creative-os.vercel.app
   AI_HELPER_TOKEN=the same secret as on Vercel
   ```
   Optional: `AI_MODEL` to pick a model, and `CLAUDE_BIN` or `CODEX_BIN` if the tools are not on your PATH (on Windows, the full path to `claude.exe` or `codex.exe`).
5. **In Creative OS**, open Settings, AI connections, and press **Use my Claude plan** or **Use my ChatGPT plan** for each provider. You can switch back to an API key at any time.

## Every day

Run `npm run ai-helper` (Node 22.9 or later) from the repository folder and leave the window open. Press Ctrl+C to stop.

## How it works and what it can do

- The helper only makes outgoing requests: every two seconds it asks Creative OS for waiting AI work, then sends back the answer. Nothing on your computer is opened to the internet.
- Claude Code runs with all tools off, no MCP servers and no saved session, in an empty temporary folder. Codex runs in a read-only sandbox in an empty temporary folder.
- Requests and answers are deleted from the database as soon as Creative OS reads them.
- Codex can read attached images but not PDFs; Claude Code reads both.
- Usage counts against your plan's normal limits.

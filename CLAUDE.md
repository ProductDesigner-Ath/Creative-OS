# Claude Code notes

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

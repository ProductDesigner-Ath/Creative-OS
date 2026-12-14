#!/usr/bin/env bash
# SessionStart: install the pinned graphify CLI if missing, then rebuild the
# local code graph (tree-sitter AST only, offline, no LLM). Never blocks a session.
# Audited version: graphify 0.9.129 (Graphify-Labs/graphify@464e551, Apache-2.0).
set -u
VERSION=0.9.129
export PATH="$HOME/.local/bin:$PATH"
export GRAPHIFY_BACKEND=none GRAPHIFY_QUERY_LOG_DISABLE=1

if ! graphify --version 2>/dev/null | grep -q "$VERSION"; then
  if command -v uv >/dev/null 2>&1; then
    uv tool install -q --force "graphifyy==$VERSION" >/dev/null 2>&1
  else
    python3 -m pip install -q --user --disable-pip-version-check "graphifyy==$VERSION" >/dev/null 2>&1
  fi
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
command -v graphify >/dev/null 2>&1 && timeout 120 graphify update . >/dev/null 2>&1
exit 0

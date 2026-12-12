#!/bin/sh
set -eu
cd "$(dirname "$0")"
node_bin=$(command -v node)
mkdir -p runs
exec env -i "$node_bin" --permission --allow-fs-read="$PWD/engine.mjs" --allow-fs-read="$PWD/../../apps/outreach/lib/boards.mjs" --allow-fs-read="$PWD/../../apps/outreach/lib/pipeline.mjs" --allow-fs-read="$PWD/runs" --allow-fs-write="$PWD/runs" engine.mjs

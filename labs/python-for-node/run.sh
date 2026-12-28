#!/usr/bin/env bash
# Runs the language and event loop examples.
set -euo pipefail
cd "$(dirname "$0")"
python() { uv run --no-project -p "$1" python "$2"; }

for name in basics/gotchas loop/01_lazy loop/02_failure loop/03_lost_task loop/04_unhandled loop/06_timeout basics/cpu; do
  echo "== $name (Python)"; python 3.15 "$name.py"
  [ -f "$name.mjs" ] && { echo "== $name (Node.js)"; node "$name.mjs" || echo "exit code $?"; }
done
echo "== without the global interpreter lock"; python 3.15t basics/cpu.py
echo "== delays of the event loop"; python 3.15 loop/05_blocking.py

#!/usr/bin/env bash
# Starts a temporary Redis, runs the limiter tests, then the semantic cache test.
# Usage: run.sh [english text file] [source code file]
set -euo pipefail

prose="$(cd "$(dirname "${1:-$0}")" && pwd)/$(basename "${1:-$0}")"
code="$(cd "$(dirname "${2:-$0}")" && pwd)/$(basename "${2:-$0}")"
cd "$(dirname "$0")"
python="${PYTHON:-python3}"
export LAB_DATA="${LAB_DATA:-$PWD/data}" LAB_MODEL="${LAB_MODEL:-$PWD/data/model}"
model="https://huggingface.co/BAAI/bge-small-en-v1.5/resolve/main"
beir="https://public.ukp.informatik.tu-darmstadt.de/thakur/BEIR/datasets"

[ -d node_modules ] || npm install --silent
docker run -d --name cws-limits -p 127.0.0.1:6399:6379 redis:8-alpine > /dev/null
trap 'docker rm -f cws-limits > /dev/null' EXIT
until docker exec cws-limits redis-cli ping > /dev/null 2>&1; do sleep 0.5; done
for file in 01_burst 02_race 03_clock 07_llm_limits 09_bucket_details 10_single_flight; do echo "== $file"; node "$file.js"; done
echo "== 08_estimate"; node 08_estimate.js "$prose" "$code"

mkdir -p "$LAB_DATA" "$LAB_MODEL"
[ -f "$LAB_MODEL/model.onnx" ] || curl -fsSL -o "$LAB_MODEL/model.onnx" "$model/onnx/model.onnx"
[ -f "$LAB_MODEL/tokenizer.json" ] || curl -fsSL -o "$LAB_MODEL/tokenizer.json" "$model/tokenizer.json"
[ -d "$LAB_DATA/quora" ] || { curl -fsSL -o "$LAB_DATA/quora.zip" "$beir/quora.zip"; unzip -qo "$LAB_DATA/quora.zip" -d "$LAB_DATA"; }
echo "== 06_pairs"; "$python" 06_pairs.py
echo "== 05_semantic_cache"; "$python" 05_semantic_cache.py
echo "== 04_redis_down"; node 04_redis_down.js

#!/usr/bin/env bash
# Downloads three models (about 1.2 GB) and SciFact in English and Polish, then runs every experiment.
set -euo pipefail

lab="$(cd "$(dirname "$0")" && pwd)"
python="${PYTHON:-python3}"
export LAB_DATA="${LAB_DATA:-$lab/data}" LAB_MODELS="${LAB_MODELS:-$lab/data/models}"
hub="https://huggingface.co"

mkdir -p "$LAB_DATA"
for pair in bge:BAAI/bge-small-en-v1.5 e5:intfloat/multilingual-e5-small nomic:nomic-ai/nomic-embed-text-v1.5; do
  dir="$LAB_MODELS/${pair%%:*}"
  mkdir -p "$dir"
  [ -f "$dir/model.onnx" ] || curl -fsSL -o "$dir/model.onnx" "$hub/${pair#*:}/resolve/main/onnx/model.onnx"
  [ -f "$dir/tokenizer.json" ] || curl -fsSL -o "$dir/tokenizer.json" "$hub/${pair#*:}/resolve/main/tokenizer.json"
done
if [ ! -d "$LAB_DATA/scifact" ]; then
  curl -fsSL -o "$LAB_DATA/scifact.zip" "https://public.ukp.informatik.tu-darmstadt.de/thakur/BEIR/datasets/scifact.zip"
  unzip -qo "$LAB_DATA/scifact.zip" -d "$LAB_DATA"
fi
if [ ! -d "$LAB_DATA/scifact-pl" ]; then
  mkdir -p "$LAB_DATA/scifact-pl/qrels"
  cp "$LAB_DATA/scifact/qrels/test.tsv" "$LAB_DATA/scifact-pl/qrels/"
  for file in corpus queries; do
    curl -fsSL "$hub/datasets/clarin-knext/scifact-pl/resolve/main/$file.jsonl.gz" | gunzip > "$LAB_DATA/scifact-pl/$file.jsonl"
  done
fi

for file in "$lab"/0*.py; do
  echo "== $(basename "$file")"
  "$python" "$file"
done

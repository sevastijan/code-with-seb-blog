#!/usr/bin/env bash
# Downloads the model and two BEIR datasets, then runs every experiment.
set -euo pipefail

lab="$(cd "$(dirname "$0")" && pwd)"
python="${PYTHON:-python3}"
export LAB_DATA="${LAB_DATA:-$lab/data}" LAB_MODEL="${LAB_MODEL:-$lab/data/model}"
model="https://huggingface.co/BAAI/bge-small-en-v1.5/resolve/main"
beir="https://public.ukp.informatik.tu-darmstadt.de/thakur/BEIR/datasets"

mkdir -p "$LAB_DATA" "$LAB_MODEL"
[ -f "$LAB_MODEL/model.onnx" ] || curl -fsSL -o "$LAB_MODEL/model.onnx" "$model/onnx/model.onnx"
[ -f "$LAB_MODEL/tokenizer.json" ] || curl -fsSL -o "$LAB_MODEL/tokenizer.json" "$model/tokenizer.json"
for set in scifact nfcorpus; do
  if [ ! -d "$LAB_DATA/$set" ]; then
    curl -fsSL -o "$LAB_DATA/$set.zip" "$beir/$set.zip"
    unzip -qo "$LAB_DATA/$set.zip" -d "$LAB_DATA"
  fi
done

for file in "$lab"/0*.py; do
  echo "== $(basename "$file")"
  "$python" "$file"
done

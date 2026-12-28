#!/usr/bin/env bash
# Downloads the model and the documentation, then runs every experiment.
set -euo pipefail

lab="$(cd "$(dirname "$0")" && pwd)"
python="${PYTHON:-python3}"
export LAB_DATA="${LAB_DATA:-$lab/data}"
model="https://huggingface.co/BAAI/bge-small-en-v1.5/resolve/main"
source="https://ftp.postgresql.org/pub/source/v18.0/postgresql-18.0.tar.gz"

mkdir -p "$LAB_DATA/model" "$LAB_DATA/pg"
[ -f "$LAB_DATA/model/model.onnx" ] || curl -fsSL -o "$LAB_DATA/model/model.onnx" "$model/onnx/model.onnx"
[ -f "$LAB_DATA/model/tokenizer.json" ] || curl -fsSL -o "$LAB_DATA/model/tokenizer.json" "$model/tokenizer.json"
if [ ! -d "$LAB_DATA/pg/postgresql-18.0" ]; then
  curl -fsSL -o "$LAB_DATA/pg/pg.tar.gz" "$source"
  tar xzf "$LAB_DATA/pg/pg.tar.gz" -C "$LAB_DATA/pg" postgresql-18.0/doc/src/sgml
fi

"$python" "$lab/corpus.py" "$LAB_DATA/pg/postgresql-18.0/doc/src/sgml" "$LAB_DATA/docs"
for file in "$lab"/0*.py; do
  echo "== $(basename "$file")"
  "$python" "$file"
done

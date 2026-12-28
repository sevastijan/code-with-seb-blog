"""Loads a BEIR dataset and ranks it with keyword search, vectors, and both combined."""
import csv, hashlib, json, os, pathlib, re
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

ROOT = pathlib.Path(os.environ["LAB_DATA"]); MODEL = pathlib.Path(os.environ["LAB_MODEL"])
tok = Tokenizer.from_file(str(MODEL / "tokenizer.json")).compile()
session = ort.InferenceSession(str(MODEL / "model.onnx"), providers=["CPUExecutionProvider"])
PREFIX = "Represent this sentence for searching relevant passages: "


def embed(texts, batch=32):
    """Normalised bge-small vectors. Text after 512 tokens is ignored."""
    key = ROOT / (hashlib.sha1("\0".join(texts).encode()).hexdigest() + ".npy")
    if key.exists(): return np.load(key)
    ids = [[101] + e.ids[:510] + [102] for e in tok.encode_batch(texts, add_special_tokens=False)]
    order = np.argsort([len(i) for i in ids]); out = np.zeros((len(ids), 384), np.float32)
    for s in range(0, len(ids), batch):
        part = order[s:s + batch]; width = max(len(ids[i]) for i in part)
        x = np.zeros((len(part), width), np.int64); m = np.zeros_like(x)
        for r, i in enumerate(part): x[r, :len(ids[i])] = ids[i]; m[r, :len(ids[i])] = 1
        v = session.run(None, {"input_ids": x, "attention_mask": m, "token_type_ids": np.zeros_like(x)})[0][:, 0]
        out[part] = v / np.linalg.norm(v, axis=1, keepdims=True)
    np.save(key, out); return out


def bm25(texts, queries, k1=1.2, b=0.75):
    words = [re.findall(r"\w+", t.lower()) for t in texts]; post = {}
    for i, w in enumerate(words):
        for t in w: post.setdefault(t, {}); post[t][i] = post[t].get(i, 0) + 1
    length = np.array([len(w) for w in words]); norm = k1 * (1 - b + b * length / length.mean()); n = len(texts)
    out = np.zeros((len(queries), n), np.float32)
    for q, text in enumerate(queries):
        for t in set(re.findall(r"\w+", text.lower())):
            if t in post:
                i = np.fromiter(post[t], int); f = np.fromiter(post[t].values(), float)
                out[q, i] += np.log(1 + (n - len(i) + .5) / (len(i) + .5)) * f * (k1 + 1) / (f + norm[i])
    return out


def load(name, depth=100):
    """Returns {system: {query: ranked ids}} and {query: {id: grade}}."""
    lines = lambda f: [json.loads(l) for l in open(ROOT / name / f)]
    docs = lines("corpus.jsonl"); qrels = {}
    for r in csv.DictReader(open(ROOT / name / "qrels/test.tsv"), delimiter="\t"):
        if int(r["score"]) > 0: qrels.setdefault(r["query-id"], {})[r["corpus-id"]] = int(r["score"])
    queries = [q for q in lines("queries.jsonl") if q["_id"] in qrels]
    texts = [f"{d['title']}\n{d['text']}" for d in docs]; ids = [d["_id"] for d in docs]; asked = [q["text"] for q in queries]
    score = {"keyword": bm25(texts, asked), "vector": embed([PREFIX + q for q in asked]) @ embed(texts).T}
    order = {s: np.argsort(-m, axis=1, kind="stable")[:, :depth] for s, m in score.items()}
    both = np.zeros_like(score["vector"])
    for o in order.values():
        for q, row in enumerate(o): both[q, row] += 1 / (60 + np.arange(1, depth + 1))
    order["hybrid"] = np.argsort(-both, axis=1, kind="stable")[:, :depth]
    return {s: {q["_id"]: [ids[i] for i in o[n]] for n, q in enumerate(queries)} for s, o in order.items()}, qrels

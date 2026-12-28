"""Embeds text with one of three small models. Vectors are normalised and cached on disk."""
import hashlib, json, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "retrieval-metrics"))
import numpy as np, onnxruntime as ort
from tokenizers import Tokenizer
ROOT = pathlib.Path(os.environ["LAB_DATA"]); MODELS = pathlib.Path(os.environ["LAB_MODELS"])
SPEC = {
    "bge": dict(first=101, last=102, pool="first", query="Represent this sentence for searching relevant passages: ", doc=""),
    "nomic": dict(first=101, last=102, pool="mean", query="search_query: ", doc="search_document: "),
    "e5": dict(first=0, last=2, pool="mean", query="query: ", doc="passage: "),
}
loaded = {}


def model(name):
    if name not in loaded:
        o = ort.SessionOptions(); o.intra_op_num_threads = 6
        loaded[name] = Tokenizer.from_file(str(MODELS / name / "tokenizer.json")).compile(), ort.InferenceSession(str(MODELS / name / "model.onnx"), o, providers=["CPUExecutionProvider"])
    return loaded[name]


def embed(name, texts, kind, prefix=None, batch=32):
    s = SPEC[name]; texts = [(s[kind] if prefix is None else prefix) + t for t in texts]
    key = ROOT / f"{name}-{hashlib.sha1(chr(0).join(texts).encode()).hexdigest()}.npy"
    if key.exists(): return np.load(key)
    tok, session = model(name); names = [i.name for i in session.get_inputs()]
    ids = [[s["first"]] + e.ids[:510] + [s["last"]] for e in tok.encode_batch(texts, add_special_tokens=False)]; order = np.argsort([len(i) for i in ids]); out = None
    for b in range(0, len(ids), batch):
        part = order[b:b + batch]; x = np.full((len(part), max(len(ids[i]) for i in part)), 1 if name == "e5" else 0, np.int64); m = np.zeros_like(x)
        for r, i in enumerate(part): x[r, :len(ids[i])] = ids[i]; m[r, :len(ids[i])] = 1
        h = session.run(None, {k: v for k, v in {"input_ids": x, "attention_mask": m, "token_type_ids": np.zeros_like(x)}.items() if k in names})[0]
        v = h[:, 0] if s["pool"] == "first" else (h * m[..., None]).sum(1) / m.sum(1, keepdims=True)
        if out is None: out = np.zeros((len(ids), v.shape[1]), np.float32)
        out[part] = v / np.linalg.norm(v, axis=1, keepdims=True)
    np.save(key, out); return out


def dataset(name):
    docs = [json.loads(l) for l in open(ROOT / name / "corpus.jsonl")]; qrels = {}
    for l in list(open(ROOT / name / "qrels/test.tsv"))[1:]:
        q, d, g = l.split("\t")
        if int(g) > 0: qrels.setdefault(q, {})[d] = int(g)
    asked = {q["_id"]: q["text"] for q in map(json.loads, open(ROOT / name / "queries.jsonl")) if q["_id"] in qrels}
    return [d["_id"] for d in docs], [f"{d['title']}\n{d['text']}" for d in docs], asked, qrels

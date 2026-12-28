"""bge-small vectors, cached on disk."""
import hashlib, os, pathlib
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

ROOT = pathlib.Path(os.environ["LAB_DATA"]); MODEL = pathlib.Path(os.environ["LAB_MODEL"])
tok = Tokenizer.from_file(str(MODEL / "tokenizer.json")).compile()
session = ort.InferenceSession(str(MODEL / "model.onnx"), providers=["CPUExecutionProvider"])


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

"""Cross-encoders: score a question and a document together."""
import hashlib, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "embeddings")); sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "emb"))
from common import *
CROSS = {"minilm": (101, 102, None, 0), "mxbai": (1, 2, 2, 0)}


def pairs(name, items, limit=512, batch=32, cache=True):
    """items: list of (question, document). Returns one score each, higher is better."""
    key = ROOT / f"{name}-{limit}-{hashlib.sha1(chr(0).join(q + chr(1) + d for q, d in items).encode()).hexdigest()}.npy"
    if cache and key.exists(): return np.load(key)
    tok, session = model(name); names = [i.name for i in session.get_inputs()]; first, sep, _, pad = CROSS[name]; qi = [e.ids for e in tok.encode_batch([q for q, _ in items], add_special_tokens=False)]; di = [e.ids for e in tok.encode_batch([d for _, d in items], add_special_tokens=False)]
    ids = [[first] + a[:128] + [sep] + b[:limit - 3 - len(a[:128])] + [sep] for a, b in zip(qi, di)]; types = [len(a[:128]) + 2 for a in qi]; order = np.argsort([len(i) for i in ids]); out = np.zeros(len(ids), np.float32)
    for s in range(0, len(ids), batch):
        part = order[s:s + batch]; x = np.full((len(part), max(len(ids[i]) for i in part)), pad, np.int64); m = np.zeros_like(x); t = np.zeros_like(x)
        for r, i in enumerate(part): x[r, :len(ids[i])] = ids[i]; m[r, :len(ids[i])] = 1; t[r, types[i]:len(ids[i])] = 1
        out[part] = session.run(None, {k: v for k, v in {"input_ids": x, "attention_mask": m, "token_type_ids": t}.items() if k in names})[0][:, 0]
    if cache: np.save(key, out)
    return out

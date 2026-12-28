"""The same reranker after a weaker search: BM25 instead of vectors. Best 20 with minilm, SciFact."""
from rerank import *
from data import bm25
ids, texts, asked, qrels = dataset("scifact"); qs = list(asked); pos = {i: n for n, i in enumerate(ids)}; o = np.argsort(-bm25(texts, list(asked.values())), axis=1, kind="stable")[:, :100]; run = {x: [ids[i] for i in o[n]] for n, x in enumerate(qs)}; base = line("BM25 only", run, qrels)
s = pairs("minilm", [(asked[x], texts[pos[i]]) for x in qs for i in run[x][:20]], limit=256).reshape(len(qs), 20); line("minilm, best 20, up to 256 tokens", {x: [run[x][i] for i in np.argsort(-s[k], kind="stable")] + run[x][20:] for k, x in enumerate(qs)}, qrels, base)

"""Does the reranker need the whole text? Best 20 with minilm, at three lengths, and an answer that sits at the end."""
from rerank import *
for d in ("scifact",):
    ids, texts, asked, qrels = dataset(d); q, v = embed("bge", list(asked.values()), "query"), embed("bge", texts, "doc"); qs = list(asked); pos = {i: n for n, i in enumerate(ids)}; run = rank(q, v, ids, qs, 100); base = line("vectors only", run, qrels)
    for limit in (512, 256, 128):
        s = pairs("minilm", [(asked[x], texts[pos[i]]) for x in qs for i in run[x][:20]], limit=limit).reshape(len(qs), 20); line(f"minilm, best 20, {limit} tokens", {x: [run[x][i] for i in np.argsort(-s[k], kind='stable')] + run[x][20:] for k, x in enumerate(qs)}, qrels, base)
r = np.random.default_rng(1); long = [n for n, t in enumerate(texts) if len(t) > 2500][:60]; ask = "What is the return period for opened items?"; answer = " Opened items can be returned within 14 days."
sc = lambda t, l=512: pairs("minilm", [(ask, x) for x in t], limit=l, cache=False)
start, end, none = sc([answer + texts[n] for n in long]), sc([texts[n] + answer for n in long]), sc([texts[n] for n in long]); print(f"  {len(long)} long texts, score with the answer at the start {np.median(start):.1f}, at the end {np.median(end):.1f}, without it {np.median(none):.1f}")

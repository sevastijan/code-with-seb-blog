"""A knowledge base where each document exists in only one language. Does the language of the question decide what is found?"""
from common import *
ids, qs, qrels, qen, den = vectors("e5", "scifact"); ip, qp, _, qpl, dpl = vectors("e5", "scifact-pl"); qpl = qpl[[qp.index(x) for x in qs]]; dpl = dpl[[{i: n for n, i in enumerate(ip)}[i] for i in ids]]; pos = {i: n for n, i in enumerate(ids)}
rows = {}
for seed in range(10):
    pl = np.random.default_rng(seed).random(len(ids)) < .5; docs = np.where(pl[:, None], dpl, den)
    for lang, q in (("English", qen), ("Polish", qpl)):
        s = q @ docs.T; same = pl if lang == "Polish" else ~pl
        def centred(s):
            out = s.copy()
            for g in (pl, ~pl): out[:, g] = (s[:, g] - s[:, g].mean(1, keepdims=True)) / s[:, g].std(1, keepdims=True)
            return out
        a, b = np.argsort(-np.where(same, s, -9), axis=1)[:, :100], np.argsort(-np.where(same, -9, s), axis=1)[:, :100]; turn = np.stack([a, b], 2).reshape(len(qs), -1)
        for label, o in (("one list", np.argsort(-s, axis=1)[:, :100]), ("five from each language", turn), ("scores centred per language", np.argsort(-centred(s), axis=1)[:, :100])):
            hit = {True: [], False: []}
            for n, x in enumerate(qs):
                for d in qrels[x]:
                    if d in pos: hit[bool(same[pos[d]])].append(pos[d] in o[n][:10])
            rows.setdefault((lang, label), []).append([np.mean(hit[True]), np.mean(hit[False]), np.mean(hit[True] + hit[False])])
for (lang, label), r in rows.items(): m = np.mean(r, 0); print(f"  {lang:8} question, {label:28} found in the top 10: same language {m[0]:4.0%}, other language {m[1]:4.0%}, all {m[2]:4.0%}")

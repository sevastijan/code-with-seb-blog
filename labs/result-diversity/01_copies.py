"""What copies do to the best ten, and three ways to remove them. NFCorpus; a quarter of the texts gets three edited copies."""
import random, sys, pathlib, time
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "embeddings"))
from common import *
ids, texts, asked, qrels = dataset("nfcorpus"); r = random.Random(5); chosen = set(r.sample(range(len(ids)), len(ids) // 4))
def edit(t, n, r):
    w = t.split(); s = t.split(". ")
    if n == 0: return "Archive copy. " + t
    if n == 1: return ". ".join(s[:-1]) if len(s) > 3 else t + " Updated."
    for i in r.sample(range(len(w)), max(1, len(w) // 20)): w[i] = r.choice(w)
    return " ".join(w)
extra = [(i, edit(texts[i], n, r)) for i in sorted(chosen) for n in range(3)]; t0 = time.time()
q, v, c = embed("bge", list(asked.values()), "query"), embed("bge", texts, "doc"), embed("bge", [t for _, t in extra], "doc"); print(f"{len(ids)} texts, {len(extra)} copies, {time.time() - t0:.0f} s")
source = np.array(list(range(len(ids))) + [i for i, _ in extra]); allv = np.vstack([v, c]); same = np.array([v[i] @ c[k] for k, (i, _) in enumerate(extra)]); print("similarity of a copy to its original, percentiles 1/10/50:", np.round(np.percentile(same, [1, 10, 50]), 3))
near = v @ v.T; np.fill_diagonal(near, 0); print("similarity of a text to its nearest OTHER text, percentiles 50/90/99:", np.round(np.percentile(near.max(1), [50, 90, 99]), 3), "share above .90/.95/.98:", [f"{np.mean(near.max(1) > x):.1%}" for x in (.9, .95, .98)])
def mmr(sim, m, lam, k=10):
    out = [int(np.argmax(sim))]; best = m[out[0]].copy()
    while len(out) < k: s = lam * sim - (1 - lam) * best; s[out] = -9; j = int(np.argmax(s)); out.append(j); best = np.maximum(best, m[j])
    return out
def threshold(m, x, k=10):
    out = []
    for j in range(len(m)):
        if all(m[j, o] < x for o in out): out.append(j)
        if len(out) == k: break
    return out
def group(src, k=10):
    seen, out = set(), []
    for j, s in enumerate(src):
        if s not in seen: seen.add(s); out.append(j)
        if len(out) == k: break
    return out
def test(vec, src, label):
    print(label); qs = list(asked); top = np.argsort(-(q @ vec.T), axis=1, kind="stable")[:, :50]
    for name, f in [("nothing", lambda s, m, z: list(range(10))), ("one per source", lambda s, m, z: group(z))] + [(f"threshold {x}", lambda s, m, z, x=x: threshold(m, x)) for x in (.98, .95, .9)] + [(f"MMR, lambda {l}", lambda s, m, z, l=l: mmr(s, m, l)) for l in (.9, .7, .5, .3)]:
        rec, nd, uniq, sims = [], [], [], []
        for n, x in enumerate(qs):
            t = top[n]; m = vec[t] @ vec[t].T; pick = f(vec[t] @ q[n], m, src[t]); docs = [ids[i] for i in src[t][pick]]; u = list(dict.fromkeys(docs)); uniq.append(len(u)); rec.append(len([i for i in u if i in qrels[x]]) / min(10, len(qrels[x]))); first = [d if d not in docs[:k] else None for k, d in enumerate(docs)]; nd.append(ndcg(first, qrels[x], 10)); a = m[np.ix_(pick, pick)]; sims.append((a.sum() - len(pick)) / (len(pick) * (len(pick) - 1)))
        print(f"  {name:18} different texts {np.mean(uniq):4.1f}  relevant found {np.mean(rec):.3f}  nDCG@10 {np.mean(nd):.3f}  similarity in the list {np.mean(sims):.3f}", flush=True)
test(v, np.arange(len(ids)), "without copies"); test(allv, source, "with copies")

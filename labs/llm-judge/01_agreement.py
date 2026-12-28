from judgments import *
import itertools
H, size = load("human"); G, _ = load("gpt4_pair"); r = np.random.default_rng(1); both = [k for k in H if k in G]; print(f"pairs with people {len(H)}, with GPT-4 {len(G)}, with both {len(both)}; human votes {sum(map(len, H.values()))}")
hh = [(x[1], y[1]) for v in H.values() for x, y in itertools.combinations(v, 2) if x[0] != y[0]]; hg = [(v[1], G[k][0][1]) for k in both for v in H[k]]
def show(label, p): x, y = zip(*p); d = [(a, b) for a, b in p if "tie" not in (a, b)]; print(f"  {label:22} {len(p):5} comparisons, same answer {np.mean([a == b for a, b in p]):.1%}, kappa {kappa(x, y):.2f}; without ties {np.mean([a == b for a, b in d]):.1%} of {len(d)}")
show("person and person", hh); show("person and GPT-4", hg); print("  ties: people", f"{np.mean([a == 'tie' for a, _ in hg]):.0%}", "GPT-4", f"{np.mean([b == 'tie' for _, b in hg]):.0%}")
print("length: how often the clearly longer answer wins (at least 1.5 times as long, no ties)")
long = lambda k: "model_a" if size[k][0] > 1.5 * size[k][1] else "model_b" if size[k][1] > 1.5 * size[k][0] else None
sel = [(v[1], G[k][0][1], long(k)) for k in both if long(k) for v in H[k]]; print(f"  {len(sel)} votes: people {np.mean([h == l for h, _, l in sel if h != 'tie']):.0%}, GPT-4 {np.mean([g == l for _, g, l in sel if g != 'tie']):.0%}, a judge that only looks at the length agrees with people in {np.mean([h == l for h, _, l in sel if h != 'tie']):.0%}")
dis = [(h, g, l) for h, g, l in sel if h != g and "tie" not in (h, g)]; print(f"  where they disagree ({len(dis)}): GPT-4 took the longer one {np.mean([g == l for _, g, l in dis]):.0%}")
print("how sure is the agreement after n labelled examples? (one human vote each, middle 95% of 5,000 samples)"); one = np.array([G[k][0][1] == H[k][0][1] for k in both])
for n in (20, 50, 100, 200, 400): s = one[r.integers(0, len(one), (5000, n))].mean(1); print(f"  n {n:3}: {np.percentile(s, 2.5):.0%} to {np.percentile(s, 97.5):.0%} around {one.mean():.0%}")

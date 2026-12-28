"""What the 400 runs say: single runs, repeated runs, result against way, and how sure a comparison is."""
import json, math, numpy as np, collections
R = [json.loads(l) for l in open("runs.jsonl")]; r = np.random.default_rng(1); by = collections.defaultdict(list)
for x in R: by[x["prompt"], x["case"]].append(x)
cases = list(dict.fromkeys(x["case"] for x in R))
def wilson(k, n, z=1.96): p = k / n; c = p + z * z / 2 / n; w = z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n); return (c - w) / (1 + z * z / n), (c + w) / (1 + z * z / n)
for p in ("first", "second"):
    print(f"{p} prompt"); m = np.array([[x["result"] and x["way"] for x in by[p, c]] for c in cases]); o = np.array([[x["result"] for x in by[p, c]] for c in cases]); w = np.array([[x["way"] for x in by[p, c]] for c in cases])
    for i, c in enumerate(cases): print(f"  {c:24} result {o[i].sum():2}/20  way {w[i].sum():2}/20  both {m[i].sum():2}/20   steps {np.mean([x['steps'] for x in by[p, c]]):.1f}")
    print(f"  all: result {o.mean():.0%}, both {m.mean():.0%}, right result by a wrong way {(o & ~w).sum()} of {o.size}"); s = m.mean(1); print(f"  one run of each case: between {m.sum(0).min()} and {m.sum(0).max()} of 10 pass; expected share of cases that pass 1 run {s.mean():.0%}, 3 in a row {(s**3).mean():.0%}, 5 in a row {(s**5).mean():.0%}")
    if p == "first": a = m
d = m.mean() - a.mean(); boot = np.array([m[i := r.integers(0, 10, 10)][np.arange(10)[:, None], r.integers(0, 20, (10, 20))].mean() - a[i][np.arange(10)[:, None], r.integers(0, 20, (10, 20))].mean() for _ in range(5000)]); print(f"second minus first: {d:+.0%}, range with new cases {np.percentile(boot, 2.5):+.0%} to {np.percentile(boot, 97.5):+.0%}")
for n in (1, 3, 5, 10): one = np.array([[a[i, r.integers(0, 20, n)].mean() for i in range(10)] for _ in range(4000)]).mean(1); two = np.array([[a[i, r.integers(0, 20, n)].mean() for i in range(10)] for _ in range(4000)]).mean(1); q = np.array([[m[i, r.integers(0, 20, n)].mean() for i in range(10)] for _ in range(4000)]).mean(1); print(f"  {n:2} runs per case: the SAME prompt differs from itself by 10 points or more in {np.mean(abs(one - two) >= .0999):.0%} of comparisons; the second prompt looks better in {np.mean(q > one):.0%}, worse in {np.mean(q < one):.0%}")
print("20 of 20 means a true rate of at least", f"{wilson(20, 20)[0]:.0%};", "10 of 10:", f"{wilson(10, 10)[0]:.0%};", "3 of 3:", f"{wilson(3, 3)[0]:.0%}")

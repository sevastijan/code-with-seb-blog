"""Wrong on single pairs, right on average? Win rate of each model by people and by GPT-4, and single comparisons of two models."""
from judgments import *
import itertools
H, _ = load("human"); G, _ = load("gpt4_pair"); keys = [k for k in H if k in G]; val = lambda w, m, k: .5 if w == "tie" else float(k[1 if w == "model_a" else 2] == m); models = sorted({m for k in keys for m in k[1:3]})
rate = {m: (np.mean([val(w, m, k) for k in keys if m in k[1:3] for _, w in H[k]]), np.mean([val(G[k][0][1], m, k) for k in keys if m in k[1:3]])) for m in models}
for m, (a, b) in sorted(rate.items(), key=lambda x: -x[1][0]): print(f"  {m:20} people {a:.0%}  GPT-4 {b:.0%}")
a, b = np.array(list(rate.values())).T; print(f"  biggest gap {abs(a - b).max():.0%}; same order of the models: {(np.argsort(a) == np.argsort(b)).all()}")
print("by group of questions, agreement of GPT-4 with people (single votes, no ties)"); names = ["writing", "roleplay", "reasoning", "math", "coding", "extraction", "stem", "humanities"]
for i, n in enumerate(names):
    p = [(w, G[k][0][1]) for k in keys if (k[0] - 81) // 10 == i for _, w in H[k]]; p = [x for x in p if "tie" not in x]; print(f"  {n:11} {np.mean([x == y for x, y in p]):.0%} of {len(p)}")

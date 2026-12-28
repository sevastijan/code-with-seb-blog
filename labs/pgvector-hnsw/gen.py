"""Generates a clustered, unit-length embedding set for the pgvector lab."""
import numpy as np, sys
rng = np.random.default_rng(42)
N, Q, D, L, C = 100_000, 200, 384, 48, 500
w = rng.pareto(1.5, C) + 0.2; w /= w.sum()
centers = rng.normal(size=(C, L))
proj = rng.normal(size=(L, D)) / np.sqrt(L)
def draw(n):
    c = rng.choice(C, n, p=w)
    z = centers[c] + 0.6 * rng.normal(size=(n, L))
    x = z @ proj + 0.15 * rng.normal(size=(n, D))
    x /= np.linalg.norm(x, axis=1, keepdims=True)
    return c, x.astype(np.float32)
f = lambda v: '[' + ','.join('%.5f' % a for a in v) + ']'
c, x = draw(N); _, y = draw(N)
with open('items.tsv', 'w') as o:
    for i in range(N):
        o.write(f"{i+1}\t{rng.integers(0,10000)}\t{c[i]}\t{rng.integers(0,20)}\t{f(x[i])}\t{f(y[i])}\n")
c, q = draw(Q)
with open('queries.tsv', 'w') as o:
    for i in range(Q): o.write(f"{i+1}\t{c[i]}\t{f(q[i])}\n")

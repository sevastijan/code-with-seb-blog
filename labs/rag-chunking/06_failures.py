"""Which questions fail: answers in tables against answers in prose, and headings that decide."""
from lab import *
def in_table(spans):
    d, a, _ = spans[0]; return DOCS[d][DOCS[d].rfind("\n", 0, a) + 1] == "|"
T = np.array([in_table(s) for _, s in QUESTIONS]); print("answers in tables:", T.sum(), "in prose:", (~T).sum())
sec = list(by_section(256)); small = list(by_section(128))
big = {}
def parents(chunks, size):
    if size not in big: big[size] = list(by_section(size))
    return [next((d, a, b) for d, a, b in big[size] if d == c[0] and a <= c[1] < b) for c in chunks]
res = {"fixed 256": run("fixed 256", fixed(256)), "section 256": run("section 256", sec), "section 256 + headings": run("section 256 + headings", sec, prefix=True),
       "section 128 + headings": run("section 128 + headings", small, prefix=True), "128 -> parent 512": run("128 -> parent 512", small, prefix=True, widen=parents(small, 512)),
       "128 -> parent 1024": run("128 -> parent 1024", small, prefix=True, widen=parents(small, 1024)),
       "256 -> parent 1024": run("256 -> parent 1024", sec, prefix=True, widen=parents(sec, 1024))}
for n, (top5, b) in res.items(): print(f"{n:24} 4000 tokens: tables {b[4000][T].mean():.2f} prose {b[4000][~T].mean():.2f}   2000 tokens: tables {b[2000][T].mean():.2f} prose {b[2000][~T].mean():.2f}")
def diff(x, y, budget):
    d = res[y][1][budget].astype(int) - res[x][1][budget].astype(int); r = np.random.default_rng(1); m = d[r.integers(0, len(d), (10000, len(d)))].mean(1)
    print(f"{budget} {x} -> {y}: won {sum(d>0)} lost {sum(d<0)} {d.mean():+.2f} [{np.percentile(m,2.5):+.2f}, {np.percentile(m,97.5):+.2f}]")
for b in (2000, 4000):
    diff("section 256", "section 256 + headings", b); diff("section 128 + headings", "128 -> parent 512", b); diff("section 128 + headings", "128 -> parent 1024", b); diff("fixed 256", "section 256 + headings", b)
print("fixed by headings (2000):"); w = res["section 256 + headings"][1][2000] & ~res["section 256"][1][2000]
for i in np.flatnonzero(w): print("  ", QUESTIONS[i][0], "|", QUESTIONS[i][1][0][0])
print("never found (4000):")
none = ~np.any([b[4000] for _, b in res.values()], axis=0)
for i in np.flatnonzero(none): print("  ", QUESTIONS[i][0])
S = QV @ embed([DOCS[d][a:b] for d, a, b in sec]).T
q = next(i for i, (t, _) in enumerate(QUESTIONS) if "simultaneous disk" in t)
print(QUESTIONS[q][0]); d, a, b = QUESTIONS[q][1][0]; k = next(i for i, c in enumerate(sec) if c[0] == d and c[1] <= a < c[2]); print(repr(DOCS[sec[k][0]][sec[k][1]:sec[k][2]][:500]), "| path:", heading_of([sec[k]])[0], "| rank", int((S[q] > S[q, k]).sum()) + 1)
P = QV @ embed([f"{h}\n\n{DOCS[c[0]][c[1]:c[2]]}" for h, c in zip(heading_of(sec), sec)]).T; print("rank with path", int((P[q] > P[q, k]).sum()) + 1)
print("sections:", sum(len(sections(d)) for d in DOCS), "over 256 tokens:", np.mean([count(DOCS[d][a:b]) > 256 for d in DOCS for a, b, _ in sections(d)]).round(2))

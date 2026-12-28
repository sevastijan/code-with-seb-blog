"""English and Polish questions against English and Polish documents."""
from common import *
for m in ("bge", "e5"):
    ids, qs, qrels, qen, den = vectors(m, "scifact"); ip, qp, _, qpl, dpl = vectors(m, "scifact-pl"); order = [qp.index(x) for x in qs]; qpl = qpl[order]; print(m)
    for label, q, d, i in (("English question, English documents", qen, den, ids), ("Polish question, Polish documents", qpl, dpl, ip), ("Polish question, English documents", qpl, den, ids), ("English question, Polish documents", qen, dpl, ip)): line(label, rank(q, d, i, qs), qrels)
    both = np.vstack([den, dpl]); o = np.argsort(-(qpl @ both.T), axis=1)[:, :10]; print(f"  Polish question, both languages in one table: {np.mean(o >= len(den)):.0%} of the top 10 is Polish"); o = np.argsort(-(qen @ both.T), axis=1)[:, :10]; print(f"  English question, both languages in one table: {np.mean(o < len(den)):.0%} of the top 10 is English")
    tok = model(m)[0]; _, a, _, _ = dataset("scifact"); _, b, _, _ = dataset("scifact-pl"); f = lambda t: np.mean([len(e.ids) for e in tok.encode_batch(t, add_special_tokens=False)]); l = lambda t: np.mean([len(e.ids) > 510 for e in tok.encode_batch(t, add_special_tokens=False)]); print(f"  tokens per document: English {f(a):.0f}, Polish {f(b):.0f}; longer than the limit: {l(a):.0%} and {l(b):.0%}")

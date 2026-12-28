"""False alarms of both checks on ordinary text: Tatoeba sentences in many languages and the code and posts of a blog."""
import bz2, collections, importlib, pathlib, sys
h = importlib.import_module("03_hidden")
for lang in sys.argv[2:]:
    L = [l.rstrip("\n").split("\t")[2] for l in bz2.open(f"{sys.argv[1]}/{lang}.tsv.bz2", "rt")][:20000]; c = collections.Counter(x for t in L for x in h.findings(t)); e = [t for t in L if h.findings(t)][:2]
    print(f"{lang} {len(L):6} sentences   any format character {sum(h.strict(t) for t in L):5}   careful check {sum(bool(h.findings(t)) for t in L):3} {dict(c)} {e}")

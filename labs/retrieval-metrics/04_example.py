"""The worked example from the articles."""
from metrics import *
relevant = {"a": 2, "b": 1, "c": 1, "d": 1}
for ranked in (["x", "a", "y", "b", "z"], ["a", "x", "y", "z", "b"], ["b", "x", "y", "a", "c"]):
    print(ranked, "recall", recall(ranked, relevant, 5), "precision", precision(ranked, relevant, 5), "hit", hit(ranked, relevant, 5), "rr", reciprocal_rank(ranked, relevant, 5),
          "ndcg %.3f exp %.3f" % (ndcg(ranked, relevant, 5), ndcg(ranked, relevant, 5, True)))

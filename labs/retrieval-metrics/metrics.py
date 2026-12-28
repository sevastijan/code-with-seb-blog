"""Retrieval metrics for one question. `ranked` is a list of ids, `relevant` maps id to grade."""
import math


def recall(ranked, relevant, k):
    return len(set(ranked[:k]) & relevant.keys()) / len(relevant)


def precision(ranked, relevant, k):
    return len(set(ranked[:k]) & relevant.keys()) / k


def hit(ranked, relevant, k):
    return float(any(doc in relevant for doc in ranked[:k]))


def reciprocal_rank(ranked, relevant, k):
    return next((1 / rank for rank, doc in enumerate(ranked[:k], 1) if doc in relevant), 0.0)


def dcg(grades, exponential=False):
    return sum((2 ** g - 1 if exponential else g) / math.log2(rank + 1) for rank, g in enumerate(grades, 1))


def ndcg(ranked, relevant, k, exponential=False):
    ideal = sorted(relevant.values(), reverse=True)[:k]
    return dcg([relevant.get(doc, 0) for doc in ranked[:k]], exponential) / dcg(ideal, exponential)


def average_precision(ranked, relevant, k):
    found = total = 0
    for rank, doc in enumerate(ranked[:k], 1):
        if doc in relevant:
            found += 1; total += found / rank
    return total / len(relevant)

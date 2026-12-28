"""The two fusion functions from the article."""


def rrf(*lists, k=60):
    points = {}
    for results in lists:
        for position, doc in enumerate(results, 1):
            points[doc] = points.get(doc, 0) + 1 / (k + position)
    return sorted(points, key=points.get, reverse=True)


def scale(scores):
    if not scores:
        return {}
    low, high = min(scores.values()), max(scores.values())
    return {doc: (s - low) / ((high - low) or 1) for doc, s in scores.items()}


def weighted(vector, words, weight=0.8):
    v, w = scale(vector), scale(words)
    total = {doc: weight * v.get(doc, 0) + (1 - weight) * w.get(doc, 0) for doc in v.keys() | w.keys()}
    return sorted(total, key=total.get, reverse=True)

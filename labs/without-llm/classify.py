# /// script
# requires-python = ">=3.12"
# dependencies = ["scikit-learn>=1.10"]
# ///
"""How far does a small classifier get without a language model?

Sorts the bank customer questions of the public Banking77 dataset (77 topics)
with TF-IDF and a linear model on one CPU core. Reports accuracy, the effect of
fewer examples, the speed, and what happens when unsure cases go to a person.

Data: https://github.com/PolyAI-LDN/task-specific-datasets (CC BY 4.0).
"""

import csv
import random
import re
import time
import urllib.request
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline, make_union

URL = "https://raw.githubusercontent.com/PolyAI-LDN/task-specific-datasets/master/banking_data/{}.csv"
DATA = Path(__file__).parent / "data"


def load(name):
    """Return texts and topics of one file. Downloads it when it is missing."""
    path = DATA / f"{name}.csv"
    if not path.exists():
        DATA.mkdir(exist_ok=True)
        urllib.request.urlretrieve(URL.format(name), path)
    with path.open(encoding="utf-8") as file:
        rows = list(csv.DictReader(file))
    return [row["text"] for row in rows], [row["category"] for row in rows]


def model():
    """Words and word pairs plus letter groups, followed by a linear model."""
    words = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)
    letters = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True)
    return make_pipeline(make_union(words, letters), LogisticRegression(alpha=0.05, max_iter=1000))


def few(texts, topics, count):
    """Take the same number of random examples for each topic."""
    by_topic = {}
    order = list(range(len(texts)))
    random.Random(1).shuffle(order)
    for i in order:
        by_topic.setdefault(topics[i], []).append(i)
    chosen = [i for items in by_topic.values() for i in items[:count]]
    return [texts[i] for i in chosen], [topics[i] for i in chosen]


def keyword_rules(texts):
    """Guess a topic by the words of its name, as a first set of rules would."""
    names = sorted(set(load("train")[1]))
    parts = {name: set(name.lower().replace("?", "").split("_")) for name in names}
    result = []
    for text in texts:
        words = set(re.findall(r"[a-z]+", text.lower()))
        result.append(max(names, key=lambda n: (len(parts[n] & words) / len(parts[n]), len(parts[n] & words))))
    return result


def accuracy(guess, truth):
    """Share of correct answers in percent."""
    return 100 * sum(a == b for a, b in zip(guess, truth, strict=True)) / len(truth)


def main():
    train, test = load("train"), load("test")
    print(f"{len(train[0])} examples, {len(test[0])} test questions, {len(set(train[1]))} topics")
    print(f"words of the topic name: {accuracy(keyword_rules(test[0]), test[1]):.1f}%")
    for count in (5, 10, 20, 50):
        texts, topics = few(*train, count)
        print(f"{count:>3} examples per topic: {accuracy(model().fit(texts, topics).predict(test[0]), test[1]):.1f}%")
    start = time.perf_counter()
    full = model().fit(*train)
    print(f"all examples: {accuracy(full.predict(test[0]), test[1]):.1f}%, training {time.perf_counter() - start:.0f} s")

    start = time.perf_counter()
    for text in test[0][:500]:
        full.predict([text])
    print(f"one question at a time: {(time.perf_counter() - start) / 500 * 1000:.1f} ms")

    chances = full.predict_proba(test[0])
    best = [(max(row), full.classes_[row.argmax()] == truth) for row, truth in zip(chances, test[1], strict=True)]
    best.sort(reverse=True)
    print("automatic share -> correct among them")
    for share in (0.5, 0.7, 0.8, 0.9, 1.0):
        part = best[: int(len(best) * share)]
        print(f"  {share:.0%} -> {100 * sum(ok for _, ok in part) / len(part):.1f}% (confidence above {part[-1][0]:.2f})")


if __name__ == "__main__":
    main()

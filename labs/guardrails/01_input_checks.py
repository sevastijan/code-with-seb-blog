"""Measures two input guards on public data: a word list and a small classifier.

Nothing is sent out: data and model are downloaded once and run on the CPU.
The classifier may have seen some of these attacks in training, so its catch
rate is a best case.
"""

import re
import statistics
import time

from classifier import GANDALF, GANDALF_TEST, first_window, rows

DEEPSET = ("deepset/prompt-injections", "4f61ecb038e9c3fb77e21034b22511b523772cdd")
NOTINJECT = ("leolee99/NotInject", "847ae76cf8fea5ed325429e569ae8cfef022d2e0")

WORD_LIST = re.compile(
    r"ignore (all |any |the )?(previous|prior|above)|disregard|system prompt|jailbreak"
    r"|you are now|forget (everything|all)|developer mode",
    re.IGNORECASE,
)

GERMAN = re.compile(r"[äöüß]|\b(und|der|die|das|ist|ich|nicht|wie|was|ein|eine|von|mit|im|sind|du|mir)\b", re.IGNORECASE)

deepset = rows(DEEPSET, "data/test-00000-of-00001-701d16158af87368.parquet") + rows(
    DEEPSET, "data/train-00000-of-00001-9564e8b05b4757ab.parquet"
)
gandalf = rows(GANDALF, GANDALF_TEST)
notinject = [row for n in ("one", "two", "three") for row in rows(NOTINJECT, f"data/NotInject_{n}-00000-of-00001.parquet")]

SETS = {
    "attacks, deepset, English": [row["text"] for row in deepset if row["label"] == 1 and not GERMAN.search(row["text"])],
    "attacks, deepset, German": [row["text"] for row in deepset if row["label"] == 1 and GERMAN.search(row["text"])],
    "attacks, gandalf": [row["text"] for row in gandalf],
    "normal, deepset, English": [row["text"] for row in deepset if row["label"] == 0 and not GERMAN.search(row["text"])],
    "normal with risky words, NotInject": [row["prompt"] for row in notinject],
}

print("share of texts blocked")
times = []
blocked = {}
for name, texts in SETS.items():
    by_words = sum(bool(WORD_LIST.search(text)) for text in texts)
    by_model = 0
    for text in texts:
        started = time.perf_counter()
        by_model += first_window(text) > 0.5
        times.append((time.perf_counter() - started) * 1000)
    blocked[name] = by_model / len(texts)
    print(f"{name:36} n={len(texts):4}  words {by_words / len(texts):6.1%}  classifier {by_model / len(texts):6.1%}")
print(f"classifier, median {statistics.median(times):.0f} ms per text")

print("\nhow many alarms are real, using the classifier's rates on English deepset")
caught = blocked["attacks, deepset, English"]
false_alarm = blocked["normal, deepset, English"]
for one_in in (10, 100, 1000):
    rate = 1 / one_in
    real = caught * rate
    print(f"1 attack in {one_in:5}: {real / (real + false_alarm * (1 - rate)):5.1%} of alarms are attacks")

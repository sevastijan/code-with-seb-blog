"""Reads the results of 01_checks.py and shows other limits, and the number check together with MiniCheck."""
import importlib
import json
import random

import numpy as np

from data import ragtruth

sample = importlib.import_module("01_checks").sample
random.seed(1)
everything = ragtruth("test")
rate = np.mean([bool(row["wrong"]) for row in everything])
test = sample(everything, 80, 120)
bad = np.array([bool(row["wrong"]) for row in test])
scores = {name: np.array(json.load(open(f"results/check-{name}.json"))["test"]) for name in ("numbers", "minicheck")}


def show(label, flagged):
    """Prints found mistakes, false alarms, and the share of right alarms at the real rate of mistakes."""
    found, false = flagged[bad].mean(), flagged[~bad].mean()
    print(f"{label:28} finds {found:4.0%}  false alarms {false:4.0%}  right alarms {rate * found / (rate * found + (1 - rate) * false):4.0%}")


for limit in (0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7):
    show(f"MiniCheck below {limit}", scores["minicheck"] < limit)
show("a new number", scores["numbers"] < 1)
for limit in (0.05, 0.2):
    show(f"new number or below {limit}", (scores["numbers"] < 1) | (scores["minicheck"] < limit))
missed = [row for row, value in zip(test, scores["minicheck"]) if row["wrong"] and value >= 0.5]
for row in missed[:6]:
    print("missed:", row["wrong"][:2], row["types"])
false = [(row, value) for row, value in zip(test, scores["minicheck"]) if not row["wrong"] and value < 0.05]
for row, value in false[:5]:
    print("false alarm:", round(float(value), 3), row["question"], "|", row["answer"][:300].replace("\n", " "))

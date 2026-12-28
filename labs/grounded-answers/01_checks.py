"""Compares ways to find answers that the passages do not support.

Every check gives one number per answer: higher means better supported. The
limit is chosen on 100 training answers and then used on 200 test answers.
"""
import json
import os
import random
import re
import time

import numpy as np
import torch
from sklearn.metrics import roc_auc_score
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

from data import ragtruth

torch.set_num_threads(4)
WORD = re.compile(r"[a-z0-9][a-z0-9'.,-]*[a-z0-9]|[a-z0-9]")
NUMBER = re.compile(r"\d+(?:[.,]\d+)*")
STOP = set("a an and are as at be by can for from has have if in is it its may no not of on or that the their there these this to was were which will with you your based given passage passages provided".split())


def sentences(text):
    """Splits an answer into sentences and list items."""
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"*-])|\n+", text)
    return [part.strip() for part in parts if len(WORD.findall(part.lower())) >= 3] or [text]


def numbers(row):
    """Share of the numbers in the answer that also stand in the passages."""
    text = re.sub(r"(?m)^\s*\d+[.)]\s|passages? \d( and \d)?", " ", row["answer"])
    found = NUMBER.findall(text)
    known = set(NUMBER.findall(row["passages"]))
    return sum(n in known for n in found) / len(found) if found else 1.0


def words(row):
    """The sentence with the smallest share of words from the passages."""
    known = set(WORD.findall(row["passages"].lower()))
    shares = []
    for sentence in sentences(row["answer"]):
        tokens = [w for w in WORD.findall(sentence.lower()) if w not in STOP]
        shares.append(sum(w in known for w in tokens) / len(tokens) if tokens else 1.0)
    return min(shares)


def batched(pairs, score, size):
    """Runs a model over pairs of text, sorted by length, and returns the scores in the old order."""
    order = sorted(range(len(pairs)), key=lambda i: len(pairs[i][0]) + len(pairs[i][1]))
    result = np.zeros(len(pairs))
    for start in range(0, len(order), size):
        part = order[start:start + size]
        with torch.inference_mode():
            result[part] = score([pairs[i] for i in part])
    return result


def lowest(rows, score, size=16):
    """Scores every sentence against the passages and keeps the lowest one."""
    pairs, owner = [], []
    for i, row in enumerate(rows):
        for sentence in sentences(row["answer"]):
            pairs.append((row["passages"], sentence))
            owner.append(i)
    values = batched(pairs, score, size)
    result = np.ones(len(rows))
    for i, value in zip(owner, values):
        result[i] = min(result[i], value)
    return result


def minicheck(rows):
    """MiniCheck, a model that was trained for exactly this job."""
    name = "lytang/MiniCheck-Flan-T5-Large"
    tokenizer = AutoTokenizer.from_pretrained(name)
    model = AutoModelForSeq2SeqLM.from_pretrained(name, dtype=torch.bfloat16).eval()

    def score(pairs):
        texts = [f"predict: {passages}{tokenizer.eos_token}{sentence}" for passages, sentence in pairs]
        inputs = tokenizer(texts, truncation=True, max_length=2048, padding=True, return_tensors="pt")
        start = torch.zeros((len(pairs), 1), dtype=torch.long)
        logits = model(**inputs, decoder_input_ids=start).logits[:, 0, [3, 209]].float()
        return logits.softmax(-1)[:, 1].numpy()
    return lowest(rows, score, size=8)


CHECKS = {"numbers": lambda rows: np.array([numbers(r) for r in rows]), "words": lambda rows: np.array([words(r) for r in rows]),
          "minicheck": minicheck}


def sample(rows, wrong, good):
    """Picks a fixed number of wrong and good answers, because wrong ones are rare."""
    return random.sample([r for r in rows if r["wrong"]], wrong) + random.sample([r for r in rows if not r["wrong"]], good)


def main():
    random.seed(1)
    everything = ragtruth("test")
    rate = np.mean([bool(row["wrong"]) for row in everything])
    test, train = sample(everything, 80, 120), sample(ragtruth("train"), 40, 60)
    for name, check in CHECKS.items():
        path = f"results/check-{name}.json"
        if not os.path.exists(path):
            started = time.time()
            scores = {"train": [float(x) for x in check(train)], "test": [float(x) for x in check(test)]}
            scores["seconds per answer"] = (time.time() - started) / (len(train) + len(test))
            json.dump(scores, open(path, "w"))
        scores = json.load(open(path))
        bad_train = np.array([bool(r["wrong"]) for r in train])
        bad = np.array([bool(r["wrong"]) for r in test])
        fit, value = np.array(scores["train"]), np.array(scores["test"])
        # The limit that finds the best balance on the training answers.
        limit = max(sorted(set(fit)), key=lambda x: (fit[bad_train] <= x).mean() - (fit[~bad_train] <= x).mean())
        flagged = value <= limit
        # Of 100 alarms, how many are right when wrong answers are as rare as in the full data?
        share = rate * flagged[bad].mean() / (rate * flagged[bad].mean() + (1 - rate) * flagged[~bad].mean())
        print(f"{name:10} AUC {roc_auc_score(bad, -value):.2f}  finds {flagged[bad].mean():.0%} of {bad.sum()} wrong answers, "
              f"alarms on {flagged[~bad].mean():.0%} of {(~bad).sum()} good ones, right alarms {share:.0%}, "
              f"{scores['seconds per answer']:.3f} s per answer", flush=True)


if __name__ == "__main__":
    main()

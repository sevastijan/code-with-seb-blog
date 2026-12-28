"""Asks a local model for answers with sources, and checks whether the sources hold.

The questions and passages come from RAGTruth. MiniCheck decides whether a
passage supports a sentence. Quotes are checked by comparing text.
"""
import argparse
import importlib
import json
import os
import re

import numpy as np

from data import sources
from remote import load

numbers_format = "Write short, complete sentences. After each sentence, put the number of the passage that supports it in square brackets, for example [2]."
quotes_format = ("First copy one to three sentences from the passages that answer the question, word for word, each on its own line in this form:\n"
                 "[2] \"copied sentence\"\nThen write a line with ANSWER: and a short answer.")
SYSTEM = "Answer the question only from the passages. "
FORMATS = {"numbers": SYSTEM + numbers_format, "quotes": SYSTEM + quotes_format}


def split(passages):
    """Turns the text of a source into a list of passages."""
    return [part.strip() for part in re.split(r"passage \d+:", passages) if part.strip()]


def cited(answer):
    """Splits an answer into sentences, each with the numbers that follow it."""
    result, start = [], 0
    for match in re.finditer(r"(?:\s*\[\d+(?:\s*,\s*\d+)*\])+[.]?", answer):
        text = answer[start:match.start()].strip(" .\n-*")
        rest = re.split(r"(?<=[.!?])\s+(?=[A-Z])|\n+", text)
        result += [(sentence, []) for sentence in rest[:-1]]
        result.append((rest[-1], [int(n) for n in re.findall(r"\d+", match.group())]))
        start = match.end()
    result += [(sentence, []) for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z])|\n+", answer[start:].strip())]
    return [(sentence, numbers) for sentence, numbers in result if len(sentence.split()) >= 3]


def plain(text):
    """Keeps letters and digits only, so that quotation marks and spaces do not matter."""
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def quotes(answer):
    """Finds the lines with a number and a quote, also when the quotation marks are missing."""
    return [(int(n), text) for n, text in re.findall(r"^\W*\[(\d+)\]:?[ \t]*[\"“]?(.+?)[\"”]?[ \t]*$", answer.split("ANSWER:")[0], re.M)]


def ask(name, rows):
    """Lets the model answer all questions in both formats and keeps the answers."""
    path = f"results/citations-{name.split('/')[-1].split(':')[0]}.json"
    if os.path.exists(path):
        return json.load(open(path))
    model = load(name, importlib.import_module("02_unanswerable").Model)
    answers = {}
    for label, system in FORMATS.items():
        chats = [[{"role": "system", "content": system}, {"role": "user", "content": "\n\n".join(f"[{i}] {p}" for i, p in enumerate(split(r["passages"]), 1)) + f"\n\nQuestion: {r['question']}"}] for r in rows]
        answers[label], _ = model.run(chats, 180)
    json.dump(answers, open(path, "w"), indent=1)
    return answers


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="Qwen/Qwen2.5-1.5B-Instruct")
    parser.add_argument("--count", type=int, default=80)
    options = parser.parse_args()
    rows = sources("QA")[:options.count]
    answers = ask(options.model, rows)
    checks = importlib.import_module("01_checks")

    claims, without, missing = [], 0, 0
    for row, answer in zip(rows, answers["numbers"]):
        parts = split(row["passages"])
        for sentence, numbers in cited(answer):
            if not numbers:
                without += 1
            elif any(n < 1 or n > len(parts) for n in numbers):
                missing += 1
            else:
                claims.append((sentence, "\n".join(parts[n - 1] for n in numbers), row["passages"]))
    support = checks.minicheck([{"passages": source, "answer": sentence} for sentence, source, _ in claims])
    anywhere = checks.minicheck([{"passages": everything, "answer": sentence} for sentence, _, everything in claims])
    print(options.model, len(rows), "questions")
    print(f"numbers: {len(claims) + without + missing} sentences, {without} without a source, {missing} with a source that does not exist")
    print(f"  source supports the sentence: {(support > .5).sum()} of {len(claims)}")
    print(f"  wrong passage, but another one supports it: {((support <= .5) & (anywhere > .5)).sum()}")
    print(f"  no passage supports it: {((support <= .5) & (anywhere <= .5)).sum()}")

    exact = other = changed = empty = 0
    for row, answer in zip(rows, answers["quotes"]):
        parts, found = [plain(p) for p in split(row["passages"])], quotes(answer)
        empty += not found
        for number, text in found:
            if 1 <= number <= len(parts) and plain(text) in parts[number - 1]:
                exact += 1
            elif any(plain(text) in part for part in parts):
                other += 1
            else:
                changed += 1
    print(f"quotes: {exact + other + changed} quotes, {exact} exact, {other} exact but with a wrong number, {changed} not in the passages, {empty} answers without a quote")
    json.dump([{"sentence": s, "source": c, "support": float(a), "anywhere": float(b)} for (s, c, _), a, b in zip(claims, support, anywhere)],
              open(f"results/citations-checked-{options.model.split('/')[-1].split(':')[0]}.json", "w"), indent=1)


if __name__ == "__main__":
    main()

"""The same 25 questions about an order log that grows: full log against a search for ten lines.

Usage: python 01_length.py <model> [ordinary orders, for example 30 400 1600] [--answers]
"""
import math
import re
import statistics
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

from client import chat
from orders import make_log, make_questions

SYSTEM = "You answer questions about the order log of a shop. Later lines correct earlier ones. Answer in one short sentence. Give numbers as digits."
KINDS = ("exact number", "other words", "corrected later", "counting", "adding up")


def search(lines, question, count=10):
    """BM25 without a library. Returns the best lines in their original order."""
    words = lambda text: re.findall(r"[a-z]+|\d+", text.lower())
    documents = [Counter(words(text)) for text in lines]
    frequency = Counter(word for document in documents for word in document)
    average = sum(sum(d.values()) for d in documents) / len(documents)

    def score(document):
        length = sum(document.values())
        return sum(math.log(1 + (len(lines) - frequency[w] + 0.5) / (frequency[w] + 0.5)) * document[w] * 2.2 / (document[w] + 1.2 * (0.25 + 0.75 * length / average)) for w in set(words(question)) if w in document)

    best = sorted(range(len(lines)), key=lambda i: -score(documents[i]))[:count]
    return [lines[i] for i in sorted(best)]


def ask(model, lines, question):
    """The log comes first and the question last, so that the provider can cache the log."""
    log = {"type": "text", "text": "Order log:\n" + "\n".join(lines)}
    if model.startswith("anthropic"):
        log["cache_control"] = {"type": "ephemeral"}
    return chat(model, [{"role": "system", "content": SYSTEM}, {"role": "user", "content": [log, {"type": "text", "text": f"\n\nQuestion: {question}"}]}], max_tokens=6000, session_id=f"log-{len(lines)}")


def main():
    arguments = [a for a in sys.argv[1:] if a != "--answers"]
    model, sizes = arguments[0], [int(a) for a in arguments[1:]] or [30, 400, 1600]
    questions = make_questions()
    print(f"\n{model}\n{'':<26}{'prompt':>9}" + "".join(f"{kind:>17}" for kind in KINDS) + f"{'all of 25':>11}{'USD':>9}{'median s':>10}")
    for size in sizes:
        lines = make_log(size)
        for way, pick in (("full log", lambda q: lines), ("search, 10 lines", lambda q: search(lines, q))):
            run = lambda item: ask(model, pick(item[1]), item[1])
            # The first request fills the cache of the provider for the others.
            replies = [run(questions[0])]
            with ThreadPoolExecutor(6) as pool:
                replies += pool.map(run, questions[1:])
            right = [check(reply["text"]) for (_, _, check), reply in zip(questions, replies)]
            cells = "".join(f"{sum(ok for ok, (k, _, _) in zip(right, questions) if k == kind):>12} of 5" for kind in KINDS)
            print(f"{size:>5} orders, {way:<12}"[:26].ljust(26) + f"{statistics.median(r['prompt_tokens'] for r in replies):>9.0f}{cells}{sum(right):>11}{sum(r['cost'] for r in replies):>9.4f}{statistics.median(r['seconds'] for r in replies):>10.1f}", flush=True)
            if "--answers" in sys.argv:
                print(*[f"      {q} -> {r['text'][:110]!r}" for ok, (_, q, _), r in zip(right, questions, replies) if not ok], sep="\n")


if __name__ == "__main__":
    main()

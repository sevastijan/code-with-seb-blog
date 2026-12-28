"""Ten requests with the same long instructions, arranged in five ways. How much does the cache save?

Usage: python 01_what_breaks_it.py <model>
"""
import random
import sys
import time
import uuid

from client import chat

RULES = "\n".join(f"Rule {i}: for product group {i}, the return period is {10 + i * 7 % 50} days, the restocking fee is {i * 3 % 20} percent, and refunds above {100 + i * 13} EUR need the approval of a team lead." for i in range(1, 101))
QUESTIONS = [f"What is the return period of product group {n}?" for n in (3, 17, 22, 31, 48, 55, 63, 77, 84, 96)]
RUN = uuid.uuid4().hex[:8]


def arrange(way, i, question, tag):
    """The messages of request number i. The tag separates the ways, so that they cannot share a cache."""
    intro = f"Shop handbook {tag}. Answer in one short sentence."
    now = f"Current time: 2026-12-28 17:{i:02}:09."
    lines = RULES.split("\n")
    if way == "rules in random order":
        random.Random(i).shuffle(lines)
    rules = "\n".join(lines)
    if way == "time at the start":
        return f"{now}\n{intro}\n{rules}", question
    if way == "customer name after the intro":
        return f"{intro}\nThe customer is number {7000 + i}.\n{rules}", question
    if way == "time with the question":
        return f"{intro}\n{rules}", f"{now}\n{question}"
    return f"{intro}\n{rules}", question


def main():
    model = sys.argv[1]
    print(f"\n{model}\n{'':<32}{'prompt':>8}{'written':>9}{'read':>8}{'hits':>9}{'USD for 10':>12}")
    for way in ("no caching asked", "same start every time", "time with the question", "time at the start", "customer name after the intro", "rules in random order"):
        replies = []
        for i, question in enumerate(QUESTIONS):
            system, user = arrange(way, i, question, f"{RUN}-{way[:9]}")
            part = {"type": "text", "text": system}
            if model.startswith("anthropic") and way != "no caching asked":
                part["cache_control"] = {"type": "ephemeral"}
            off = {"prompt_cache_options": {"mode": "explicit"}} if model.startswith("openai") and way == "no caching asked" else {}
            replies.append(chat(model, [{"role": "system", "content": [part]}, {"role": "user", "content": user}], max_tokens=300, session_id=f"{RUN}-{way}", **off))
            time.sleep(0.5)
        mean = lambda key: sum(r[key] for r in replies) / len(replies)
        print(f"{way:<32}{mean('prompt_tokens'):>8.0f}{mean('cache_write_tokens'):>9.0f}{mean('cached_tokens'):>8.0f}{sum(r['cached_tokens'] > 0 for r in replies):>6}/10{sum(r['cost'] for r in replies):>12.5f}", flush=True)


if __name__ == "__main__":
    main()

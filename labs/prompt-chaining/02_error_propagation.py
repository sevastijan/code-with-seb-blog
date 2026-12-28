"""A wrong value from step 1: does step 2 notice?

One line of a correct extraction is damaged on purpose, then the writing step runs in three setups.
Usage: python 02_error_propagation.py <model> [cases]
"""
import copy
import importlib
import json
import random
import re
import sys
from concurrent.futures import ThreadPoolExecutor

from llm import chat

orders = importlib.import_module("01_chain_vs_single")

TASK = "Write a short reply that confirms this order to the customer. List every product with its quantity."
CHECK = """First compare the order with the email, line by line, including the changes the customer asked for.
If any product or quantity differs, return only the word MISMATCH. Otherwise return only the reply."""


def damage(order, kind, seed):
    """Drop one product, or change one quantity."""
    broken = copy.deepcopy(order)
    name = random.Random(seed).choice(sorted(broken["items"]))
    if kind == "dropped line":
        del broken["items"][name]
    elif kind == "wrong quantity":
        broken["items"][name] += 10
    return broken


def write(model, case, order, setup):
    parts = [TASK]
    if setup == "order, email and check":
        parts.append(CHECK)
    parts.append(f"Order: {json.dumps(order)}")
    if setup != "order only":
        parts.append(f"Customer email:\n{case['email']}")
    return chat(model, [{"role": "user", "content": "\n\n".join(parts)}], temperature=0, max_tokens=6000)["text"]


def outcome(text, case, order):
    """stopped, repaired (the reply has the true quantity) or passed on."""
    if "MISMATCH" in text:
        return "stopped"
    changed = [name for name in case["items"] if order["items"].get(name) != case["items"][name]]
    lower = text.lower().replace("*", "")
    for name in changed:
        line = next((line for line in lower.split("\n") if name in line), "")
        numbers = re.findall(r"\d+", line) if line.count(",") < 3 else re.findall(rf"(\d+)\D{{0,4}}{name}", line)
        if str(case["items"][name]) not in numbers or str(order["items"].get(name)) in numbers:
            return "passed on"
    return "repaired" if changed else "passed on"


def main():
    model = sys.argv[1]
    count = int(sys.argv[2]) if len(sys.argv) > 2 else 30
    cases = [orders.make_case(seed, 12) for seed in range(count)]
    print(f"{model}, {count} orders with 12 lines")
    print(f"{'damage':<16}{'writer sees':<26}{'stopped':>9}{'repaired':>10}{'passed on':>11}")
    for kind in ("dropped line", "wrong quantity", "none"):
        for setup in ("order only", "order and email", "order, email and check"):
            if kind == "none" and setup != "order, email and check":
                continue

            def run(pair):
                seed, case = pair
                order = damage({"items": case["items"], "express": case["express"]}, kind, seed)
                return outcome(write(model, case, order, setup), case, order)

            with ThreadPoolExecutor(10) as pool:
                results = list(pool.map(run, enumerate(cases)))
            print(f"{kind:<16}{setup:<26}{results.count('stopped'):>9}{results.count('repaired'):>10}{results.count('passed on'):>11}", flush=True)


if __name__ == "__main__":
    main()

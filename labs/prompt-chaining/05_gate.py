"""A gate in code between extraction and the next step.

The model must account for every catalogue product found in the email: ordered, or excluded with a reason.
Code finds the products by name, so the gate does not depend on the model noticing its own mistake.
Usage: python 05_gate.py <model> [cases] [lines per order]
"""
import importlib
import json
import sys
from concurrent.futures import ThreadPoolExecutor

from llm import chat

orders = importlib.import_module("01_chain_vs_single")


def extract(model, case):
    prompt = f"""Extract the final order from the email. Use product names from this list: {', '.join(orders.PRICES)}.
Apply corrections and cancellations. Every product that the email mentions but the customer does not want now
(removed, or from an older order) goes to "excluded".
Return only JSON: {{"items": [{{"name": string, "qty": number}}], "express": boolean, "excluded": [{{"name": string, "reason": string}}]}}

Email:
{case['email']}"""
    return orders.parse(chat(model, [{"role": "user", "content": prompt}], temperature=0, max_tokens=8000)["text"]) or {}


def gate(email, data):
    """Problems that code can prove without knowing the right answer."""
    ordered = {row.get("name"): row.get("qty") for row in data.get("items", [])}
    excluded = {row.get("name") for row in data.get("excluded", [])}
    mentioned = {name for name in orders.PRICES if name in email}
    problems = [f"not accounted for: {name}" for name in sorted(mentioned - ordered.keys() - excluded)]
    problems += [f"not in the email: {name}" for name in sorted(ordered.keys() - mentioned, key=str)]
    problems += [f"both ordered and excluded: {name}" for name in sorted(ordered.keys() & excluded)]
    problems += [f"bad quantity: {name}" for name, qty in ordered.items() if not isinstance(qty, int) or qty < 1]
    return problems


def main():
    model = sys.argv[1]
    count = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    size = int(sys.argv[3]) if len(sys.argv) > 3 else 30
    cases = [orders.make_case(seed, size) for seed in range(count)]
    with ThreadPoolExecutor(12) as pool:
        answers = list(pool.map(lambda case: extract(model, case), cases))
    good = [orders.clean_order(a) == {"items": c["items"], "express": c["express"]} for a, c in zip(answers, cases)]
    stopped = [bool(gate(c["email"], a)) for a, c in zip(answers, cases)]
    dropped = 0
    for answer, case, ok in zip(answers, cases, good):
        if ok:
            damaged = json.loads(json.dumps(answer))
            damaged["items"].pop(len(damaged["items"]) // 2)
            dropped += bool(gate(case["email"], damaged))
    print(f"{model}, {count} orders with {size} lines")
    print(f"  wrong extractions {good.count(False)}, stopped by the gate {sum(s and not g for s, g in zip(stopped, good))}")
    print(f"  right extractions {good.count(True)}, stopped by mistake {sum(s and g for s, g in zip(stopped, good))}")
    print(f"  one line removed on purpose from the right ones: stopped {dropped} of {good.count(True)}")
    for case, answer, ok in zip(cases, answers, good):
        if not ok:
            got = (orders.clean_order(answer) or {"items": {}})["items"]
            wrong = {n: (case["items"].get(n), got.get(n)) for n in case["items"].keys() | got.keys() if case["items"].get(n) != got.get(n)}
            print(f"    expected, got: {wrong}")


if __name__ == "__main__":
    main()

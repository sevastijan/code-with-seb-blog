"""Two tasks of your own, nine models: accuracy, real cost and time next to the list price.

- orders: read an order email with corrections and compute the total (cases of the prompt-chaining lab)
- labels: sort customer messages by written rules (cases of the prompt-versioning lab)
Usage: python 01_own_test.py [cases of the order task]
"""
import importlib
import re
import statistics
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import httpx

from client import chat

for lab in ("prompt-chaining", "prompt-versioning"):
    sys.path.append(f"../{lab}")
orders = importlib.import_module("01_chain_vs_single")
labels = importlib.import_module("01_small_edits")

MODELS = ["anthropic/claude-haiku-5.5", "openai/gpt-6-luna", "mistralai/mistral-5-nano", "qwen/qwen4-35b-a3b", "deepseek/deepseek-v4.1-flash", "google/gemma-4-26b-a4b-it",
          "z-ai/glm-5.3-flash", "thinkingmachines/inkling-2-mini", "ibm-granite/granite-4.2-8b"]
ORDER_PROMPT = orders.RULES + "\n\n" + orders.PRICE_LIST + "\n\nApply every change in the email, then compute the total. End with a line 'TOTAL: <number>'.\n\nEmail:\n"


def order_task(model, case):
    """True when the last stated total is right."""
    reply = chat(model, [{"role": "user", "content": ORDER_PROMPT + case["email"]}], max_tokens=6000)
    found = re.findall(r"TOTAL:\W*([\d,]+\.\d\d)", reply["text"])
    return bool(found) and abs(float(found[-1].replace(",", "")) - case["total"]) < 0.011, reply


def label_task(model, case):
    """True when the answer is exactly the expected label, in any case."""
    reply = chat(model, [{"role": "system", "content": labels.BASE}, {"role": "user", "content": case[0]}], max_tokens=3000)
    return re.sub(r"[^a-z]", "", reply["text"].lower()) == case[1], reply


def main():
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 40
    prices = {m["id"]: m["pricing"] for m in httpx.get("https://openrouter.ai/api/v1/models", timeout=60).json()["data"]}
    tasks = {"orders": (order_task, [orders.make_case(seed, 12) for seed in range(count)]), "labels": (label_task, labels.CASES)}

    def measure(job):
        name, model = job
        run, cases = tasks[name]
        with ThreadPoolExecutor(10) as pool:
            return job, list(pool.map(lambda case: run(model, case), cases))

    with ThreadPoolExecutor(18) as pool:
        results = dict(pool.map(measure, [(name, model) for name in tasks for model in MODELS]))
    for name, (_, cases) in tasks.items():
        print(f"\n{name}, {len(cases)} cases\n{'model':<34}{'list USD per 1M in/out':>24}{'right':>7}{'output tokens':>15}{'USD per 1000':>14}{'USD per 1000 right':>20}{'median s':>10}{'slowest s':>11}")
        for model in MODELS:
            rows = results[name, model]
            right, cost = sum(ok for ok, _ in rows), sum(r["cost"] for _, r in rows)
            listed = f"{float(prices[model]['prompt']) * 1e6:.3f} / {float(prices[model]['completion']) * 1e6:.3f}"
            seconds = [r["seconds"] for _, r in rows]
            print(f"{model:<34}{listed:>24}{right:>7}{sum(r['completion_tokens'] for _, r in rows) / len(rows):>15.0f}{cost / len(rows) * 1000:>14.3f}{cost / max(right, 1) * 1000:>20.3f}{statistics.median(seconds):>10.1f}{max(seconds):>11.1f}")


if __name__ == "__main__":
    main()

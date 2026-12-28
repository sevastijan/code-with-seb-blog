"""What a model does with a validation error.

One line is removed from a correct invoice, so the lines no longer add up to the total. The model
gets the error in three ways. The original text is needed to restore the line.
Usage: python 04_repair_loop.py <model> [invoices]
"""
import json
import random
import sys
from concurrent.futures import ThreadPoolExecutor

from client import chat

GOODS = ["printer paper", "toner", "desk fan", "extension lead", "label tape", "hand soap", "coffee beans", "whiteboard pens", "door stop", "phone stand"]
SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["lines", "total"],
    "properties": {
        "lines": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["name", "amount"],
                  "properties": {"name": {"type": "string"}, "amount": {"type": "number"}}}},
        "total": {"type": "number"},
    },
}


def make_case(seed):
    rng = random.Random(seed)
    lines = [{"name": name, "amount": round(rng.uniform(5, 180), 2)} for name in rng.sample(GOODS, 6)]
    total = round(sum(line["amount"] for line in lines), 2)
    text = "Invoice 2026/12\n" + "\n".join(f"{line['name']} .... {line['amount']:.2f}" for line in lines) + f"\nTotal due: {total:.2f} EUR"
    truth = {"lines": lines, "total": total}
    broken = {"lines": [line for i, line in enumerate(lines) if i != rng.randrange(6)], "total": total}
    if len(broken["lines"]) == 6:
        broken["lines"].pop()
    return text, truth, broken


def problem(data):
    """The business rule that a schema cannot express."""
    added = round(sum(line["amount"] for line in data["lines"]), 2)
    return None if abs(added - data["total"]) < 0.011 else f"The lines add up to {added:.2f}, but total is {data['total']:.2f}."


def messages(setup, text, broken):
    ask = f"Extract the invoice as JSON.\n\n{text}"
    if setup == "ask again":
        return [{"role": "user", "content": ask}]
    if setup == "answer and error":
        return [{"role": "user", "content": f"This JSON failed validation. Fix it.\n\n{json.dumps(broken)}\n\nError: {problem(broken)}"}]
    return [
        {"role": "user", "content": ask},
        {"role": "assistant", "content": json.dumps(broken)},
        {"role": "user", "content": f"Validation failed: {problem(broken)} Compare your answer with the invoice and return the corrected JSON."},
    ]


def main():
    model = sys.argv[1]
    cases = [make_case(seed) for seed in range(int(sys.argv[2]) if len(sys.argv) > 2 else 40)]
    print(f"{model}, {len(cases)} invoices with one line missing\n{'the model gets':<30}{'passes the check':>17}{'really right':>14}{'passes but wrong':>18}")
    for setup in ("answer and error", "ask again", "invoice, answer and error"):
        def run(case):
            text, truth, broken = case
            reply = chat(model, messages(setup, text, broken), max_tokens=4000, provider={"require_parameters": True},
                         response_format={"type": "json_schema", "json_schema": {"name": "invoice", "strict": True, "schema": SCHEMA}})
            try:
                data = json.loads(reply["text"])
            except json.JSONDecodeError:
                return False, False, None, broken
            key = lambda d: (sorted((line["name"], line["amount"]) for line in d["lines"]), d["total"])
            return problem(data) is None, key(data) == key(truth), data, broken

        with ThreadPoolExecutor(15) as pool:
            rows = list(pool.map(run, cases))
        fake = [row for row in rows if row[0] and not row[1]]
        print(f"{setup:<30}{sum(r[0] for r in rows):>17}{sum(r[1] for r in rows):>14}{len(fake):>18}", flush=True)
        if fake:
            changed = sum(row[2]["total"] != row[3]["total"] for row in fake)
            print(f"    how: total changed {changed}, line added or changed {len(fake) - changed}; example {json.dumps(fake[0][2])[-150:]}")


if __name__ == "__main__":
    main()

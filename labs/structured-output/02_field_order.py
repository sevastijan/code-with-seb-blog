"""Does the order of fields in the schema change the answer?

The model prices a 12-line order. The schema has only a total, the working after or before it, or a
list of priced lines before it. With reasoning off, the fields are the only place to think.
Usage: python 02_field_order.py <model> [orders]
"""
import importlib
import json
import sys
from concurrent.futures import ThreadPoolExecutor

from client import chat

orders = importlib.import_module("01_chain_vs_single")
FIELDS = {
    "working": {"type": "string", "description": "The calculation, line by line"},
    "total": {"type": "number"},
    "lines": {"type": "array", "items": {
        "type": "object", "additionalProperties": False, "required": ["name", "qty", "amount"],
        "properties": {"name": {"type": "string"}, "qty": {"type": "integer"}, "amount": {"type": "number"}},
    }},
}
SHAPES = {"total only": ["total"], "total, working": ["total", "working"], "working, total": ["working", "total"], "lines, total": ["lines", "total"]}


def run(model, case, names, effort):
    schema = {"type": "object", "additionalProperties": False, "required": names, "properties": {name: FIELDS[name] for name in names}}
    text = f"What is the total of the final order?\n{orders.PRICE_LIST}\n{orders.RULES}\n\nEmail:\n{case['email']}"
    reply = chat(model, [{"role": "user", "content": text}], max_tokens=9000, reasoning={"effort": effort},
                 response_format={"type": "json_schema", "json_schema": {"name": "price", "strict": True, "schema": schema}},
                 provider={"require_parameters": True})
    if reply["finish"] == "content_filter":
        return "refused", reply["completion_tokens"]
    try:
        right = abs(json.loads(reply["text"])["total"] - case["total"]) < 0.011
    except (json.JSONDecodeError, KeyError, TypeError):
        right = False
    return "right" if right else "wrong", reply["completion_tokens"]


def main():
    model = sys.argv[1]
    cases = [orders.make_case(3000 + seed, 12) for seed in range(int(sys.argv[2]) if len(sys.argv) > 2 else 30)]
    print(f"{model}, {len(cases)} orders\n{'reasoning':<11}{'fields':<18}{'right':>6}{'wrong':>7}{'refused':>9}{'output tokens':>15}")
    for effort in ("none", "medium"):
        for shape, names in SHAPES.items():
            with ThreadPoolExecutor(15) as pool:
                rows = list(pool.map(lambda case: run(model, case, names, effort), cases))
            results = [result for result, _ in rows]
            print(f"{effort:<11}{shape:<18}{results.count('right'):>6}{results.count('wrong'):>7}{results.count('refused'):>9}{sum(t for _, t in rows) / len(rows):>15.0f}", flush=True)


if __name__ == "__main__":
    main()

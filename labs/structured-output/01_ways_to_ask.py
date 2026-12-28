"""Four ways to ask for JSON, on messages where some of the facts are missing.

Usage: python 01_ways_to_ask.py <model> [messages]
"""
import json
import random
import sys
from concurrent.futures import ThreadPoolExecutor

import jsonschema

from client import chat

REASONS = {
    "damaged": ["The screen arrived cracked.", "One leg was broken when I opened the box."],
    "wrong_item": ["You sent me the blue one, I ordered black.", "This is a completely different model than the one I bought."],
    "late": ["It came two weeks after the date you promised, I no longer need it.", "The delivery missed the birthday it was meant for."],
    "changed_mind": ["Nothing wrong with it, I just don't like it as much as I thought.", "I found that I don't really need it."],
}
FIELDS = ["order_id", "purchase_date", "phone", "refund_to"]


def make_case(seed):
    rng = random.Random(seed)
    reason = rng.choice(list(REASONS))
    day = rng.randrange(1, 29)
    truth = {
        "order_id": f"R-{rng.randrange(10000, 99999)}",
        "purchase_date": f"2026-11-{day:02d}",
        "phone": f"+48 {rng.randrange(500, 899)} {rng.randrange(100, 999)} {rng.randrange(100, 999)}",
        "refund_to": rng.choice(["card", "store_credit"]),
    }
    say = {
        "order_id": f"The order is {truth['order_id']}.",
        "purchase_date": f"I bought it on {day} November 2026.",
        "phone": f"You can call me on {truth['phone']}.",
        "refund_to": "Please put the money back on my card." if truth["refund_to"] == "card" else "Store credit is fine for me.",
    }
    missing = [field for field in FIELDS if rng.random() < 0.5]
    sentences = [rng.choice(REASONS[reason])] + [say[field] for field in FIELDS if field not in missing]
    rng.shuffle(sentences)
    for field in missing:
        truth[field] = None
    return {"text": "Hello, I want to return something. " + " ".join(sentences) + " Regards, Ola", "truth": {"reason": reason, **truth}, "missing": missing}


def schema(nullable):
    maybe = lambda kind: {"type": [kind, "null"]} if nullable else {"type": kind}
    refund = {"type": "string", "enum": ["card", "store_credit"]}
    return {
        "type": "object",
        "additionalProperties": False,
        "required": ["reason", *FIELDS],
        "properties": {
            "reason": {"type": "string", "enum": list(REASONS)},
            "order_id": maybe("string"),
            "purchase_date": maybe("string"),
            "phone": maybe("string"),
            "refund_to": {"anyOf": [refund, {"type": "null"}]} if nullable else refund,
        },
    }


def prompt(case, nullable):
    null = " or null" if nullable else ""
    rule = "\nUse null when the message does not state a value." if nullable else ""
    return f"""Extract the return request as JSON with these fields:
- reason: damaged, wrong_item, late or changed_mind
- order_id: string{null}
- purchase_date: YYYY-MM-DD{null}
- phone: string{null}
- refund_to: card or store_credit{null}{rule}
Return only the JSON object.

Message:
{case['text']}"""


def strict(nullable):
    return {"type": "json_schema", "json_schema": {"name": "return_request", "strict": True, "schema": schema(nullable)}}


VARIANTS = {
    "prompt only": (True, None),
    "JSON mode": (True, {"type": "json_object"}),
    "schema, no null allowed": (False, strict(False)),
    "schema, null allowed": (True, strict(True)),
}


def run(model, case, nullable, response_format):
    options = {"response_format": response_format, "provider": {"require_parameters": True}} if response_format else {}
    messages = [{"role": "user", "content": prompt(case, nullable)}]
    return chat(model, messages, max_tokens=3000, **options)["text"]


# Text a model writes when it has nothing to say but must return a string.
BLANKS = {"", "null", "none", "n/a", "unknown", "string", "not provided", "not stated"}


def same(field, got, want):
    if field == "phone" and got and want:
        digits = lambda value: "".join(filter(str.isdigit, value))
        return digits(got) == digits(want)
    return got == want


def main():
    model = sys.argv[1]
    cases = [make_case(seed) for seed in range(int(sys.argv[2]) if len(sys.argv) > 2 else 50)]
    absent = sum(len(case["missing"]) for case in cases)
    present = len(cases) * (len(FIELDS) + 1) - absent
    print(f"without a refund method: {sum('refund_to' in case['missing'] for case in cases)}")
    print(f"{model}, {len(cases)} messages, {present} stated values, {absent} missing values")
    print(f"{'variant':<26}{'parses':>8}{'fits schema':>13}{'stated ok':>11}{'blank text':>12}{'made up':>9}  made-up values")
    for name, (nullable, response_format) in VARIANTS.items():
        with ThreadPoolExecutor(12) as pool:
            texts = list(pool.map(lambda case: run(model, case, nullable, response_format), cases))
        parsed = valid = right = blank = fenced = 0
        examples = []
        for text, case in zip(texts, cases):
            try:
                data = json.loads(text)
            except json.JSONDecodeError:
                fenced += "```" in text
                continue
            parsed += 1
            valid += jsonschema.Draft202012Validator(schema(nullable)).is_valid(data)
            for field, want in case["truth"].items():
                if want is not None:
                    right += same(field, data.get(field), want)
                elif str(data.get(field) or "").strip().lower() not in BLANKS:
                    examples.append(f"{field}={data[field]!r}")
                elif data.get(field) is not None:
                    blank += 1
        print(f"{name:<26}{parsed:>8}{valid:>13}{right:>11}{blank:>12}{len(examples):>9}  {', '.join(sorted(set(examples), key=examples.index)[:4])}{f'  ({fenced} answers in a code fence)' if fenced else ''}", flush=True)


if __name__ == "__main__":
    main()

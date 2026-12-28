"""Schema changes: which stored answers and which readers break, and what a new enum value does to a model.

Usage: python 05_schema_changes.py                 offline compatibility table
       python 05_schema_changes.py <model> [...]   classification before and after an enum change
"""
import json
import random
import sys
from concurrent.futures import ThreadPoolExecutor

import jsonschema

from client import chat

BASE = {
    "type": "object", "additionalProperties": False, "required": ["category", "amount", "note"],
    "properties": {
        "category": {"type": "string", "enum": ["billing", "bug", "account"]},
        "amount": {"type": "number"},
        "note": {"type": ["string", "null"]},
    },
}
OLD_DOCS = [{"category": "billing", "amount": 12.5, "note": None}, {"category": "bug", "amount": 0, "note": "x"}]


def changed(edit):
    schema = json.loads(json.dumps(BASE))
    edit(schema)
    return schema


def add(name, spec, required):
    def edit(schema):
        schema["properties"][name] = spec
        if required:
            schema["required"].append(name)
    return edit


def rename(schema):
    schema["properties"]["amount_cents"] = schema["properties"].pop("amount")
    schema["required"] = ["category", "amount_cents", "note"]


CHANGES = {
    "add optional field": (add("tags", {"type": "string"}, False), {"category": "bug", "amount": 1, "note": None, "tags": "a"}),
    "add required nullable field": (add("tags", {"type": ["string", "null"]}, True), {"category": "bug", "amount": 1, "note": None, "tags": None}),
    "add enum value": (lambda s: s["properties"]["category"]["enum"].append("sales"), {"category": "sales", "amount": 1, "note": None}),
    "remove enum value": (lambda s: s["properties"]["category"]["enum"].remove("bug"), {"category": "billing", "amount": 1, "note": None}),
    "remove field": (lambda s: (s["properties"].pop("note"), s["required"].remove("note")), {"category": "bug", "amount": 1}),
    "rename field": (rename, {"category": "bug", "amount_cents": 100, "note": None}),
    "allow null": (lambda s: s["properties"]["amount"].update(type=["number", "null"]), {"category": "bug", "amount": None, "note": None}),
    "change unit, same name": (lambda s: None, {"category": "bug", "amount": 1250, "note": None}),
}


def tolerant(schema):
    """The same schema for reading: unknown fields are ignored."""
    return {**schema, "additionalProperties": True}


def table():
    ok = lambda schema, docs: "ok" if all(jsonschema.Draft202012Validator(schema).is_valid(doc) for doc in docs) else "breaks"
    print(f"{'change':<30}{'new code, old data':>20}{'old code, new data':>20}{'old tolerant reader':>21}")
    for name, (edit, new_doc) in CHANGES.items():
        print(f"{name:<30}{ok(changed(edit), OLD_DOCS):>20}{ok(BASE, [new_doc]):>20}{ok(tolerant(BASE), [new_doc]):>21}")


TICKETS = {
    "billing": ["I was charged twice this month.", "The invoice has the wrong company name.", "Why is there a new fee on my bill?", "My card was declined but the money left my account.", "I need a receipt for October."],
    "bug": ["The export file is empty.", "Search returns nothing since yesterday.", "The app closes when I open settings.", "Dates in the report are one day off.", "The save button stays grey."],
    "account": ["I can't log in with my new phone.", "Please change the email on my profile.", "How do I delete a teammate's access?", "I want to close my account.", "I never got the password reset mail."],
}
# Clear for a human, but no old category fits.
SALES = ["Do you offer a discount for 200 seats?", "Can someone show us the product next week?", "Which plan includes single sign-on?", "Is there a price list for schools?", "We compare vendors, what makes you different?"]
# On the border between an old category and the new one.
BORDER = ["Can I switch to the yearly plan and pay less?", "We want to add 30 users, what will the next invoice be?", "My trial ends tomorrow, how do I keep my data?", "Is the price on my invoice still valid if we upgrade?", "How do I move my account to the business plan?"]


DEFINITIONS = """
billing: a charge, invoice, receipt or payment that already exists
bug: something in the product does not work
account: login, profile, access or closing an account
other: anything else, including questions before a purchase"""


def classify(model, text, labels, repeat, defined=False):
    schema = {"type": "object", "additionalProperties": False, "required": ["category"], "properties": {"category": {"type": "string", "enum": labels}}}
    reply = chat(model, [{"role": "user", "content": f"Classify this support ticket.{DEFINITIONS if defined else ''}\n\n{text}"}], repeat=repeat, max_tokens=2000, provider={"require_parameters": True},
                 response_format={"type": "json_schema", "json_schema": {"name": "ticket", "strict": True, "schema": schema}})
    return json.loads(reply["text"])["category"]


def drift(model, repeats=4):
    versions = {"v1": ["billing", "bug", "account"], "v2, sales added": ["billing", "bug", "account", "sales"], "v1 with other": ["billing", "bug", "account", "other"], "other, defined": ["billing", "bug", "account", "other"]}
    groups = {"clear old tickets": [t for texts in TICKETS.values() for t in texts], "sales tickets": SALES, "border tickets": BORDER}
    truth = {t: label for label, texts in TICKETS.items() for t in texts}
    print(f"\n{model}, every ticket {repeats} times")
    for name, labels in versions.items():
        for group, texts in groups.items():
            jobs = [(t, r) for t in texts for r in range(repeats)]
            with ThreadPoolExecutor(15) as pool:
                got = list(pool.map(lambda job: classify(model, job[0], labels, job[1], name == "other, defined"), jobs))
            counts = {label: got.count(label) for label in labels if got.count(label)}
            right = f", right {sum(g == truth[t] for g, (t, _) in zip(got, jobs))} of {len(jobs)}" if texts[0] in truth else ""
            print(f"  {name:<17}{group:<20}{counts}{right}", flush=True)


if __name__ == "__main__":
    random.seed(0)
    table()
    for model in sys.argv[1:]:
        drift(model)

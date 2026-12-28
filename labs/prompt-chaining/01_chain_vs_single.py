"""One prompt, three model steps, and two model steps with code in the middle.

The task: read an order email, price it by the shop's rules, write a confirmation.
The generator knows the right answer, so every score below is computed, not judged.
Usage: python 01_chain_vs_single.py <model> [cases] [order sizes, for example 3,12,30]
"""
import json
import random
import re
import statistics
import sys
from concurrent.futures import ThreadPoolExecutor

from llm import chat

KINDS = ["desk lamp", "notebook", "cable box", "whiteboard", "pen set", "footrest", "monitor arm", "paper tray", "wall clock", "coat rack"]
COLOURS = ["black", "white", "grey", "green", "blue"]
_rng = random.Random(7)
PRICES = {f"{colour} {kind}": round(_rng.uniform(2, 90), 2) for kind in KINDS for colour in COLOURS}
RULES = """Pricing rules:
- A line with a quantity of 10 or more gets 10% off that line.
- Standard shipping is 12.00. Express shipping is 24.00.
- Shipping is free when the goods cost 600.00 or more after line discounts.
- The total is the goods after discounts plus shipping, rounded to two decimals."""
PRICE_LIST = "Price list:\n" + "\n".join(f"- {name}: {price:.2f}" for name, price in PRICES.items())
REPLY_RULES = """The reply states how many different products are in the final order, the total, and the delivery time
(5 working days for standard, 2 for express). It has at most 60 words and does not mention removed products."""
NUMBERS = "zero one two three four five six seven eight nine ten eleven twelve".split()


def price(order):
    """The pricing rules as code."""
    goods = sum(PRICES[name] * qty * (0.9 if qty >= 10 else 1) for name, qty in order["items"].items())
    shipping = 0 if goods >= 600 else 24 if order["express"] else 12
    return round(goods + shipping, 2)


def make_case(seed, size):
    """An order email with `size` lines, followed by changes to about a quarter of them."""
    rng = random.Random(f"{seed}-{size}")
    names = rng.sample(list(PRICES), size + 1)
    items = {name: rng.choice([1, 2, 3, 4, 6, 7, 11, 12, 15, 24]) for name in names[:size]}
    express = rng.random() < 0.5
    lines = [f"- {qty} x {name}" for name, qty in items.items()]
    changed = rng.sample(names[:size], max(1, size // 4))
    notes, removed = [], []
    for index, name in enumerate(changed):
        if index % 3 == 0:
            extra = rng.choice([1, 2, 5])
            items[name] += extra
            notes.append(f"I need {extra} more of the {name} than I wrote above.")
        elif index % 3 == 1:
            del items[name]
            removed.append(name)
            notes.append(f"Please drop the {name}, we found some in storage.")
        else:
            items[name] = items[name] * 2
            notes.append(f"Double the {name}, another team wants the same.")
    notes.append(f"Last month we also got {rng.choice([2, 5, 8])} of the {names[size]}, no need for more.")
    ship = "We need it fast, so express please." if express else "No rush, standard delivery is fine."
    email = "Hi, could you send us:\n" + "\n".join(lines) + "\n\n" + " ".join(notes) + f" {ship}\nThanks, Marta"
    order = {"items": items, "express": express}
    return {"email": email, **order, "total": price(order), "removed": removed}


def parse(text):
    """The first JSON object in an answer, or None."""
    match = re.search(r"\{.*\}", text, re.S)
    try:
        return json.loads(match.group(0)) if match else None
    except json.JSONDecodeError:
        return None


def clean_order(data):
    """Normalise the extracted order so that it can be compared and priced."""
    try:
        items = {str(row["name"]).lower().strip(): int(row["qty"]) for row in data["items"]}
        return {"items": {name: qty for name, qty in items.items() if qty}, "express": bool(data["express"])}
    except (TypeError, KeyError, ValueError):
        return None


def reply_ok(reply, case):
    """The reply has the right count, total and delivery time, no removed product, and fits the limit."""
    text = str(reply).lower().replace(",", "")
    count = len(case["items"])
    counts = [rf"\b{count}\b"] + ([rf"\b{NUMBERS[count]}\b"] if count < len(NUMBERS) else [])
    return (
        f"{case['total']:.2f}" in text
        and any(re.search(pattern, text) for pattern in counts)
        and re.search(r"\b(2|two)\b" if case["express"] else r"\b(5|five)\b", text) is not None
        and not any(name in text for name in case["removed"])
        and len(text.split()) <= 60
    )


def ask(model, prompt):
    return chat(model, [{"role": "user", "content": prompt}], temperature=0, max_tokens=8000)


def single(model, case):
    prompt = f"""Read the order email, price it and write a confirmation reply.
{PRICE_LIST}
{RULES}
{REPLY_RULES}
Return only JSON: {{"items": [{{"name": string, "qty": number}}], "express": boolean, "total": number, "reply": string}}

Email:
{case['email']}"""
    answer = ask(model, prompt)
    data = parse(answer["text"]) or {}
    return clean_order(data), data.get("total"), data.get("reply", ""), [answer]


def extract(model, case):
    prompt = f"""Extract the final order from the email. Use product names from this list: {', '.join(PRICES)}.
Apply corrections and cancellations. Ignore older orders.
Return only JSON: {{"items": [{{"name": string, "qty": number}}], "express": boolean}}

Email:
{case['email']}"""
    answer = ask(model, prompt)
    return clean_order(parse(answer["text"])), answer


def write(model, order, total):
    prompt = f"""Write a reply that confirms this order.
{REPLY_RULES}
Return only the reply text.

Order: {json.dumps(order)}
Total: {total}"""
    return ask(model, prompt)


def chain(model, case, use_code):
    order, first = extract(model, case)
    if order is None:
        return None, None, "", [first]
    answers = [first]
    if use_code:
        total = price(order) if all(name in PRICES for name in order["items"]) else None
    else:
        second = ask(model, f"""Calculate the total of this order.
{PRICE_LIST}
{RULES}
Return only JSON: {{"total": number}}

Order: {json.dumps(order)}""")
        answers.append(second)
        total = (parse(second["text"]) or {}).get("total")
    last = write(model, order, f"{total:.2f}" if isinstance(total, (int, float)) else total)
    return order, total, last["text"], answers + [last]


VARIANTS = {
    "one prompt": single,
    "three model steps": lambda model, case: chain(model, case, False),
    "model, code, model": lambda model, case: chain(model, case, True),
}


def score(row, case):
    """Which parts of one answer are right: order, total, reply."""
    order, total, reply, _ = row
    return (
        order == {"items": case["items"], "express": case["express"]},
        isinstance(total, (int, float)) and abs(total - case["total"]) < 0.011,
        bool(reply_ok(reply, case)),
    )


def main():
    model = sys.argv[1]
    count = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    sizes = [int(size) for size in (sys.argv[3] if len(sys.argv) > 3 else "3,12,30").split(",")]
    print(f"{model}, {count} orders per size, correct answers out of {count}")
    print(f"{'lines':>5} {'variant':<20}{'order':>7}{'total':>7}{'reply':>7}{'all':>7}{'tokens in/out':>16}{'p50 s':>7}{'USD/1000':>10}")
    for size in sizes:
        cases = [make_case(seed, size) for seed in range(count)]
        for name, run in VARIANTS.items():
            with ThreadPoolExecutor(10) as pool:
                rows = list(pool.map(lambda case: run(model, case), cases))
            scores = [score(row, case) for row, case in zip(rows, cases)]
            order, total, reply = (sum(column) for column in zip(*scores))
            answers = [row[3] for row in rows]
            tokens_in = statistics.mean(sum(a["prompt_tokens"] for a in group) for group in answers)
            tokens_out = statistics.mean(sum(a["completion_tokens"] for a in group) for group in answers)
            seconds = statistics.median(sum(a["seconds"] for a in group) for group in answers)
            cost = statistics.mean(sum(a["cost"] for a in group) for group in answers) * 1000
            print(f"{size:>5} {name:<20}{order:>7}{total:>7}{reply:>7}{sum(map(all, scores)):>7}"
                  f"{f'{tokens_in:.0f}/{tokens_out:.0f}':>16}{seconds:>7.1f}{cost:>10.3f}", flush=True)


if __name__ == "__main__":
    main()

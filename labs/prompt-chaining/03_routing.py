"""Routing requests between a small and a large model.

Both models answer every request once. Each routing strategy is then scored on the recorded
answers, so all strategies see the same data.
Usage: python 03_routing.py <small model> <large model> [requests per kind]
"""
import datetime
import importlib
import json
import random
import statistics
import sys
from concurrent.futures import ThreadPoolExecutor

from llm import chat

orders = importlib.import_module("01_chain_vs_single")

TICKETS = {
    "billing": ["I was charged twice for March.", "My invoice shows the wrong VAT number.", "Why did the price go up this month?"],
    "bug": ["The export button does nothing since the update.", "The page shows a 500 error when I save.", "Dates are off by one day in the report."],
    "account": ["I can't log in after changing my phone.", "Please change the email on my profile.", "How do I remove a teammate who left?"],
    "sales": ["Do you offer a discount for 200 seats?", "Can we get a demo next week?", "Which plan includes SSO?"],
}


def due_date(rng):
    """A deadline in working days with two holidays, short to ask and long to work out."""
    start = datetime.date(2026, 1, 5) + datetime.timedelta(days=rng.randrange(200))
    while start.weekday() > 4:
        start += datetime.timedelta(days=1)
    days = rng.randrange(35, 75)
    holidays = set()
    while len(holidays) < 2:
        day = start + datetime.timedelta(days=rng.randrange(5, 40))
        if day.weekday() < 5:
            holidays.add(day)
    left, day = days, start
    while left:
        day += datetime.timedelta(days=1)
        if day.weekday() < 5 and day not in holidays:
            left -= 1
    text = (f"A ticket was opened on {start:%A} {start.isoformat()}. It is due {days} working days later. Weekends and the holidays "
            f"{' and '.join(sorted(d.isoformat() for d in holidays))} do not count, and the opening day is day zero. What is the due date (YYYY-MM-DD)?")
    return text, day.isoformat()


def make_requests(count):
    requests = []
    for seed in range(count):
        rng = random.Random(seed)
        label = rng.choice(list(TICKETS))
        requests.append(("short, easy", f"Classify this ticket as billing, bug, account or sales: {rng.choice(TICKETS[label])}", label))
        big, middle = orders.make_case(1000 + seed, 30), orders.make_case(2000 + seed, 12)
        requests.append(("long, easy", f"Does this customer want express or standard delivery?\n\n{big['email']}", "express" if big["express"] else "standard"))
        requests.append(("short, hard", *due_date(rng)))
        for kind, case in (("medium, hard", middle), ("long, hard", big)):
            requests.append((kind, f"What is the total of the final order?\n{orders.PRICE_LIST}\n{orders.RULES}\n\nEmail:\n{case['email']}", case["total"]))
    return requests


def answer(model, text, repeat=0):
    prompt = f'{text}\n\nReturn only JSON: {{"answer": string or number}}'
    return chat(model, [{"role": "user", "content": prompt}], max_tokens=10000, repeat=repeat)


def value(reply):
    data = orders.parse(reply["text"])
    got = data.get("answer") if isinstance(data, dict) else None
    # "standard delivery" is as good as "standard".
    return got.lower().removesuffix(" delivery").strip() if isinstance(got, str) else got


def right(reply, expected):
    got = value(reply)
    if isinstance(expected, float):
        try:
            return abs(float(str(got).replace(",", "")) - expected) < 0.011
        except ValueError:
            return False
    return got == expected


def classify(model, text):
    """Ask the small model whether the request needs the large one."""
    prompt = f"""Decide which model should answer the request below. Do not answer the request.
"small": classification, lookup, reading one fact from a text.
"large": several steps of arithmetic, date calculations, or rules applied to many items.
Return only JSON: {{"model": "small" or "large"}}

<request>
{text}
</request>"""
    return chat(model, [{"role": "user", "content": prompt}], temperature=0, max_tokens=2000)


def main():
    small, large = sys.argv[1:3]
    requests = make_requests(int(sys.argv[3]) if len(sys.argv) > 3 else 20)
    with ThreadPoolExecutor(16) as pool:
        first = pool.map(lambda r: answer(small, r[1]), requests)
        second = pool.map(lambda r: answer(small, r[1], 1), requests)
        strong = pool.map(lambda r: answer(large, r[1]), requests)
        picks = pool.map(lambda r: classify(small, r[1]), requests)
        first, second, strong, picks = map(list, (first, second, strong, picks))

    expected = [r[2] for r in requests]
    small_ok = [right(a, e) for a, e in zip(first, expected)]
    large_ok = [right(a, e) for a, e in zip(strong, expected)]
    print(f"small: {small}\nlarge: {large}\n\n{'kind':<15}{'requests':>9}{'small ok':>10}{'large ok':>10}{'sent to large by classifier':>30}")
    to_large = [(orders.parse(p["text"]) or {}).get("model") != "small" for p in picks]
    for kind in dict.fromkeys(r[0] for r in requests):
        rows = [i for i, r in enumerate(requests) if r[0] == kind]
        print(f"{kind:<15}{len(rows):>9}{sum(small_ok[i] for i in rows):>10}{sum(large_ok[i] for i in rows):>10}{sum(to_large[i] for i in rows):>30}")

    everyone = range(len(requests))
    same = [str(value(a)) == str(value(b)) and value(a) is not None for a, b in zip(first, second)]
    # Each strategy: indexes sent to the large model, and the calls paid for before that decision.
    strategies = {
        "always small": ([False] * len(requests), lambda i: []),
        "always large": ([True] * len(requests), lambda i: []),
        "length over 1000 characters": ([len(r[1]) > 1000 for r in requests], lambda i: []),
        "small model classifies": (to_large, lambda i: [picks[i]]),
        "two small answers disagree": ([not s for s in same], lambda i: [first[i], second[i]]),
        "oracle": ([not a and b for a, b in zip(small_ok, large_ok)], lambda i: []),
    }
    print(f"\n{'strategy':<30}{'right':>7}{'to large':>10}{'USD/1000':>10}{'p50 s':>8}{'p95 s':>8}")
    for name, (route, before) in strategies.items():
        good, cost, seconds = 0, 0.0, []
        for i in everyone:
            paid = before(i)
            cascade = name.startswith("two small")
            final = strong[i] if route[i] else first[i]
            good += large_ok[i] if route[i] else small_ok[i]
            calls = paid + ([final] if route[i] or not cascade else [])
            cost += sum(call["cost"] for call in calls)
            # The two cheap answers run at the same time, everything else in sequence.
            seconds.append(max(c["seconds"] for c in paid) + (final["seconds"] if route[i] else 0) if cascade else sum(c["seconds"] for c in calls))
        p95 = statistics.quantiles(seconds, n=20)[-1]
        print(f"{name:<30}{good:>7}{sum(route):>10}{cost / len(requests) * 1000:>10.2f}{statistics.median(seconds):>8.1f}{p95:>8.1f}")


if __name__ == "__main__":
    main()

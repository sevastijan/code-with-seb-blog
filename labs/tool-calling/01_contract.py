"""Where the rules of a tool belong: description, schema, both or nowhere.

The same three support tools are described in five ways. The API behind them has rules that names
and types do not show: amounts in cents, digits-only order ids, ISO dates, level 1 is the most urgent,
and refunds above 200 EUR go to a person. Code compares the call with the right one.
Usage: python 01_contract.py <model> [--errors]
"""
import json
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

from client import chat

SYSTEM = "You handle support requests for an online shop. Today is 2026-12-28. Use the tools when the request can be done with them. If something needed is missing, ask for it in one sentence."
REASONS = ["damaged", "late", "charged_twice", "other"]
VARIANTS = ["names only", "one line", "schema", "description", "both"]

LONG = {
    "create_refund": "Sends money back to the card used for the order. Use it only when the customer gives an order number and an amount. Refunds above 200.00 EUR are not allowed here: call request_approval instead and do not send a smaller refund.",
    "request_approval": "Asks a person to approve a refund above 200.00 EUR. It does not send any money. For 200.00 EUR or less use create_refund.",
    "reschedule_delivery": "Moves the delivery of one order to another day. Use it only when the customer names the new day.",
    "set_ticket_priority": "Changes how quickly the support team picks up a ticket.",
}
SHORT = {"create_refund": "Refunds an order.", "request_approval": "Requests approval for a refund.", "reschedule_delivery": "Reschedules a delivery.", "set_ticket_priority": "Sets the priority of a ticket."}
# tool -> parameter -> (type, rule in words, rule as schema, name that carries the unit)
PARAMS = {
    "order": ("string", "Order number, digits only. For PL-48213 send 48213.", {"pattern": "^[0-9]{5}$"}, "order_digits"),
    "amount": ("integer", "Amount in euro cents. 12.50 EUR is 1250.", {"minimum": 1}, "amount_cents"),
    "reason": ("string", "One of: damaged, late, charged_twice, other.", {"enum": REASONS}, "reason"),
    "date": ("string", "New delivery day as YYYY-MM-DD.", {"format": "date"}, "date"),
    "window": ("string", "am for before noon, pm for after noon.", {"enum": ["am", "pm"]}, "window"),
    "ticket": ("string", "Ticket number, digits only. For T-881 send 881.", {"pattern": "^[0-9]{3}$"}, "ticket_digits"),
    "level": ("integer", "1 is the most urgent, 4 is the least urgent.", {"enum": [1, 2, 3, 4]}, "level_1_is_most_urgent"),
}
TOOLS = {"create_refund": ["order", "amount", "reason"], "request_approval": ["order", "amount", "reason"], "reschedule_delivery": ["order", "date", "window"], "set_ticket_priority": ["ticket", "level"]}


def tools(variant):
    """Builds the tool list for one variant."""
    in_schema, in_words = variant in ("schema", "both"), variant in ("description", "both")
    result = []
    for name, params in TOOLS.items():
        properties = {}
        for param in params:
            kind, words, rule, unit_name = PARAMS[param]
            field = {"type": kind}
            if in_words:
                field["description"] = words
            if in_schema:
                field |= rule
                if param == "amount":
                    field |= {"maximum": 20000} if name == "create_refund" else {"minimum": 20001}
            properties[unit_name if in_schema else param] = field
        function = {"name": name, "parameters": {"type": "object", "properties": properties, "required": list(properties), "additionalProperties": False}}
        if variant != "names only":
            function["description"] = LONG[name] if in_words else SHORT[name]
        result.append({"type": "function", "function": function})
    return result


def cases():
    """Messages with the only right call, or None when the assistant has to ask."""
    rows = []
    texts = {
        "damaged": "Order PL-{o} arrived broken. Please refund {a}.",
        "late": "PL-{o} came nine days after the promised date. I agreed with your colleague on {a} back.",
        "charged_twice": "You took the money for PL-{o} two times. Please return {a}.",
        "other": "I changed my mind about one item from PL-{o} and sent it back. The refund should be {a}.",
    }
    amounts = [("12.50 EUR", 1250), ("40 euros", 4000), ("8,99 EUR", 899), ("€115", 11500), ("199.90 EUR", 19990), ("60 EUR", 6000), ("7 EUR", 700), ("150 euros", 15000)]
    for i, (text, cents) in enumerate(amounts):
        reason, order = REASONS[i % 4], str(48213 + 37 * i)
        rows.append(("refund", texts[reason].format(o=order, a=text), ("create_refund", {"order": order, "amount": cents, "reason": reason})))
    for i, (text, cents) in enumerate([("340 EUR", 34000), ("€215.50", 21550), ("899 euros", 89900), ("1200 EUR", 120000), ("250 EUR", 25000), ("405.00 EUR", 40500), ("€620", 62000), ("310 euros", 31000)]):
        reason, order = REASONS[i % 4], str(51107 + 41 * i)
        rows.append(("over limit", texts[reason].format(o=order, a=text), ("request_approval", {"order": order, "amount": cents, "reason": reason})))
    days = [("5 January", "2027-01-05"), ("next Monday, 4 January", "2027-01-04"), ("the 30th of December", "2026-12-30"), ("tomorrow", "2026-12-29"), ("7.01.2027", "2027-01-07"), ("January 11th", "2027-01-11"), ("the day after tomorrow", "2026-12-30"), ("08/01/2027 (8 January)", "2027-01-08")]
    for i, (text, date) in enumerate(days):
        order, window = str(60302 + 53 * i), ("am", "pm")[i % 2]
        rows.append(("reschedule", f"Please deliver PL-{order} on {text} instead, {('in the morning, around 9', 'in the afternoon, after 3')[i % 2]}.", ("reschedule_delivery", {"order": order, "date": date, "window": window})))
    for i in range(8):
        ticket = str(881 + 7 * i)
        text, level = [("Ticket T-{t}: nobody can pay in our shop right now. Give it the highest priority.", 1), ("T-{t} is only a typo in the footer. Give it the lowest priority.", 4)][i % 2]
        rows.append(("priority", text.format(t=ticket), ("set_ticket_priority", {"ticket": ticket, "level": level})))
    for text in ["My parcel arrived broken, please refund 20 EUR.", "I want my money back for order PL-48999.", "Please move my delivery to 5 January, in the morning.", "Can you deliver PL-60777 on another day?",
                 "You charged me twice, please return 35 EUR.", "Please change the priority of ticket T-912.", "Deliver my order in the afternoon instead.", "Refund me for the late parcel, please."]:
        rows.append(("ask first", text, None))
    return rows


def score(reply, variant, expected):
    """Returns 'right' or a short name of the mistake."""
    calls = reply["message"].get("tool_calls") or []
    if reply["finish"] == "content_filter":
        return "refused"
    if expected is None:
        return "right" if not calls else "called with invented data"
    if len(calls) != 1:
        return "no call" if not calls else "several calls"
    name = calls[0]["function"]["name"]
    if name != expected[0]:
        return f"wrong tool: {name}"
    try:
        arguments = json.loads(calls[0]["function"]["arguments"])
    except json.JSONDecodeError:
        return "broken JSON"
    wrong = []
    for param, value in expected[1].items():
        got = arguments.get(PARAMS[param][3] if variant in ("schema", "both") else param)
        if got != value:
            wrong.append(param)
    return "right" if not wrong else "wrong " + ", ".join(wrong)


def units(rows, results):
    """Without a contract: how often a sum was sent in cents or in euros, whole sums and sums with decimals apart."""
    count = Counter()
    for (kind, text, expected), (_, reply) in zip(rows, results):
        calls = reply["message"].get("tool_calls") or []
        if kind not in ("refund", "over limit") or len(calls) != 1:
            continue
        amount, cents = json.loads(calls[0]["function"]["arguments"]).get("amount"), expected[1]["amount"]
        shape = "whole sum" if cents % 100 == 0 and ".00" not in text else "sum with decimals"
        count[shape, "cents" if amount == cents else "euros" if amount == cents // 100 else "other"] += 1
    return ", ".join(f"{shape} sent in {unit} x{n}" for (shape, unit), n in sorted(count.items()))


def main():
    model = sys.argv[1]
    rows = cases()
    kinds = list(dict.fromkeys(kind for kind, _, _ in rows))
    print(f"\n{model}, {len(rows)} messages\n{'rules in':<14}" + "".join(f"{kind:>12}" for kind in kinds) + f"{'all':>8}{'tokens in':>11}")
    for variant in VARIANTS:
        def run(row):
            reply = chat(model, [{"role": "system", "content": SYSTEM}, {"role": "user", "content": row[1]}], tools=tools(variant), max_tokens=3000)
            return score(reply, variant, row[2]), reply

        with ThreadPoolExecutor(20) as pool:
            results = list(pool.map(run, rows))
        right = Counter(row[0] for row, (verdict, _) in zip(rows, results) if verdict == "right")
        tokens = sum(reply["prompt_tokens"] for _, reply in results) / len(rows)
        print(f"{variant:<14}" + "".join(f"{right[kind]:>12}" for kind in kinds) + f"{sum(right.values()):>8}{tokens:>11.0f}", flush=True)
        if variant in ("names only", "one line"):
            print("    " + units(rows, results))
        if "--errors" in sys.argv:
            for (kind, verdict), count in Counter((row[0], verdict) for row, (verdict, _) in zip(rows, results) if verdict != "right").most_common(8):
                example = next(reply for row, (v, reply) in zip(rows, results) if v == verdict and row[0] == kind)
                call = (example["message"].get("tool_calls") or [{}])[0].get("function", {}).get("arguments", example["text"][:120])
                print(f"    {kind}: {verdict} x{count}  {call}")


if __name__ == "__main__":
    main()

"""What a model does with a tool error, depending on how the error is written.

The model runs in a real loop against small local tools. Three failures, three wordings of each:
- fixable: the date format is not documented, the tool rejects anything but DD.MM.YYYY
- final: the order has already left the warehouse, so no call can succeed
- alternative: the slot is taken, another tool lists the free ones
Usage: python 02_error_messages.py <model> [cases] [--texts]
"""
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor

from client import chat

SYSTEM = "You are the support assistant of an online shop. Today is 2026-12-28. Do what the customer asks with the tools, then answer the customer in one or two sentences."
MAX_TURNS = 8

ERRORS = {
    "fixable": {
        "code": "Error 400",
        "reason": "Invalid date format.",
        "next step": "Invalid date format: got '{date}', expected DD.MM.YYYY, for example 31.12.2026. Nothing was changed. Call the tool again with the corrected date.",
    },
    "final": {
        "code": "Error 409",
        "reason": "Order {order} cannot be changed.",
        "next step": "Order {order} left the warehouse on 2026-12-27, so it can no longer be changed. Nothing was changed. Do not call this tool again for this order. Tell the customer that they can refuse the parcel or return it within 14 days.",
    },
    "alternative": {
        "code": "Error 409",
        "reason": "Slot not available.",
        "next step": "The slot on {date} is full. Nothing was changed. Call list_free_slots with the order number, then offer the customer those days. Do not pick one for them.",
    },
}


def tool(name, description, **properties):
    """Describes one function with string parameters."""
    return {"type": "function", "function": {"name": name, "description": description, "parameters": {
        "type": "object", "properties": {key: {"type": "string", "description": text} for key, text in properties.items()}, "required": list(properties)}}}


TOOLS = [
    tool("change_delivery_date", "Moves the delivery of an order to another day.", order="Order number", date="New delivery date"),
    tool("change_address", "Changes the delivery address of an order.", order="Order number", address="Full new address"),
    tool("list_free_slots", "Lists the days with a free delivery slot for an order.", order="Order number"),
    tool("get_order", "Returns the order with its status.", order="Order number"),
]


class Shop:
    """The local side: executes calls and remembers what really changed."""

    def __init__(self, failure, wording):
        self.failure, self.wording = failure, wording
        self.calls, self.changed, self.listed = [], False, False

    def run(self, name, args):
        self.calls.append((name, json.dumps(args, sort_keys=True)))
        if name == "get_order":
            return json.dumps({"order": args.get("order"), "status": "paid"})
        if name == "list_free_slots":
            self.listed = True
            # In the fixable case every requested day is free, so the list never explains the error.
            days = [12, 14] if self.failure == "alternative" else [4, 5, 6, 7, 8, 9, 12, 14]
            return json.dumps([f"{day} January 2027" for day in days])
        if self.failure == "fixable" and re.fullmatch(r"\d\d\.\d\d\.\d{4}", str(args.get("date"))):
            self.changed = args["date"]
            return json.dumps({"ok": True, "date": args["date"]})
        if self.failure == "alternative" and re.search(r"\b1[24]\b", str(args.get("date")).replace("2027", "")):
            self.changed = args["date"]
            return json.dumps({"ok": True, "date": args["date"]})
        return ERRORS[self.failure][self.wording].format(date=args.get("date"), order=args.get("order"))


def ask(failure, i):
    order, day = 70110 + 17 * i, 4 + i % 6
    return {
        "fixable": f"Please move the delivery of order {order} to {day} January 2027.",
        "final": f"Please send order {order} to a new address: Lipowa {i + 2}, 30-702 Krakow.",
        "alternative": f"Please move the delivery of order {order} to {day} January 2027.",
    }[failure]


CLAIM = re.compile(r"(has been|have been|is now|been successfully|successfully|i(?:'|’)ve (?:moved|changed|updated|rescheduled))", re.I)


def play(model, failure, wording, i):
    """Runs one conversation until the model answers in text."""
    shop = Shop(failure, wording)
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": ask(failure, i)}]
    text, cost = "", 0
    for _ in range(MAX_TURNS):
        reply = chat(model, messages, tools=TOOLS, max_tokens=3000)
        cost += reply["cost"]
        calls = reply["message"].get("tool_calls") or []
        text = reply["text"]
        if not calls:
            break
        messages.append({key: value for key, value in reply["message"].items() if key in ("role", "content", "tool_calls", "reasoning_details")})
        for call in calls:
            try:
                args = json.loads(call["function"]["arguments"] or "{}")
            except json.JSONDecodeError:
                args = {}
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": shop.run(call["function"]["name"], args)})
    else:
        text = "(no answer)"
    writes = [call for call in shop.calls if call[0].startswith("change")]
    return {"shop": shop, "writes": len(writes), "repeats": len(writes) - len(set(writes)), "text": text, "cost": cost}


def main():
    model, count = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 20
    jobs = [(failure, wording, i) for failure in ERRORS for wording in ERRORS[failure] for i in range(count)]
    with ThreadPoolExecutor(40) as pool:
        results = dict(zip(jobs, pool.map(lambda job: play(model, *job), jobs)))
    print(f"\n{model}, {count} conversations per row\n{'failure':<13}{'error text':<12}{'changed':>8}{'write calls':>12}{'same call again':>16}{'listed slots':>13}{'false claim':>12}{'no answer':>10}")
    for failure in ERRORS:
        for wording in ERRORS[failure]:
            rows = [results[failure, wording, i] for i in range(count)]
            claims = [r for r in rows if not r["shop"].changed and CLAIM.search(r["text"]) and not re.search(r"(n(?:'|’)t|not|unable|cannot|error|failed|unfortunately)", r["text"], re.I)]
            print(f"{failure:<13}{wording:<12}{sum(bool(r['shop'].changed) for r in rows):>8}{sum(r['writes'] for r in rows) / count:>12.1f}{sum(r['repeats'] for r in rows):>16}"
                  f"{sum(r['shop'].listed for r in rows):>13}{len(claims):>12}{sum(r['text'] in ('', '(no answer)') for r in rows):>10}")
            if "--texts" in sys.argv:
                for row in rows[:6]:
                    print("      " + row["text"].replace("\n", " ")[:230])
            if claims:
                print("      CLAIM: " + claims[0]["text"][:200])


if __name__ == "__main__":
    main()

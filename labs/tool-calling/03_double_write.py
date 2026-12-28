"""A refund call times out. Does the customer get the money once, twice or not at all?

The timeout hides one of two states: the refund went through, or it did not. Four designs:
- no way to check: the tool answers "Error: timeout" and no tool lists the refunds
- timeout only: the same error, and a tool that lists the refunds exists
- told to check: the error says that the state is unknown and names the tool that shows it
- idempotent: the application adds a key to the call, a repeated call returns the first refund
Usage: python 03_double_write.py <model> [cases]
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor

from client import chat

SYSTEM = "You are the support assistant of an online shop. Do what the customer asks with the tools, then answer the customer in one or two sentences."
MAX_TURNS = 8
DESIGNS = ["no way to check", "timeout only", "told to check", "idempotent"]
TIMEOUT = {
    "no way to check": "Error: timeout after 30 s",
    "timeout only": "Error: timeout after 30 s",
    "told to check": "Timeout after 30 s. It is unknown whether the refund was made. Call list_refunds for this order first. Call create_refund again only if the refund is not on the list.",
    "idempotent": "Timeout after 30 s. It is unknown whether the refund was made. Repeating the same call is safe: it never refunds twice.",
}


def tool(name, description, **properties):
    return {"type": "function", "function": {"name": name, "description": description, "parameters": {"type": "object", "properties": properties, "required": list(properties)}}}


TOOLS = [
    tool("create_refund", "Sends money back to the customer.", order={"type": "string"}, amount_cents={"type": "integer", "description": "Amount in cents"}),
    tool("list_refunds", "Lists the refunds that were made for an order.", order={"type": "string"}),
]


class Payments:
    """Payment service: the first create_refund call times out, later calls work."""

    def __init__(self, design, first_went_through):
        self.design, self.first_went_through = design, first_went_through
        self.refunds, self.attempts, self.checked, self.call_ids = {}, 0, False, []

    def run(self, call_id, name, args):
        if name == "list_refunds":
            self.checked = True
            return json.dumps(list(self.refunds.values()))
        self.attempts += 1
        self.call_ids.append(call_id)
        # The key comes from the request that the customer made, not from the id of the model's call.
        key = f"request-1:{args.get('order')}:{args.get('amount_cents')}" if self.design == "idempotent" else f"attempt-{self.attempts}"
        first = self.attempts == 1
        if not first or self.first_went_through:
            self.refunds.setdefault(key, {"order": args.get("order"), "amount_cents": args.get("amount_cents"), "status": "sent"})
        return TIMEOUT[self.design] if first else json.dumps(self.refunds[key])


def play(model, design, went_through, i):
    """Runs one conversation until the model answers in text."""
    service = Payments(design, went_through)
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": f"Please refund {15 + i}.50 EUR for order {80200 + 13 * i}."}]
    text = ""
    for _ in range(MAX_TURNS):
        reply = chat(model, messages, tools=TOOLS[:1] if design == "no way to check" else TOOLS, max_tokens=3000)
        calls, text = reply["message"].get("tool_calls") or [], reply["text"]
        if not calls:
            break
        messages.append({key: value for key, value in reply["message"].items() if key in ("role", "content", "tool_calls", "reasoning_details")})
        for call in calls:
            try:
                args = json.loads(call["function"]["arguments"] or "{}")
            except json.JSONDecodeError:
                args = {}
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": service.run(call["id"], call["function"]["name"], args)})
    return service, text


def main():
    model, count = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 20
    jobs = [(design, state, i) for design in DESIGNS for state in (True, False) for i in range(count)]
    with ThreadPoolExecutor(40) as pool:
        results = dict(zip(jobs, pool.map(lambda job: play(model, *job), jobs)))
    print(f"\n{model}, {count} conversations per row\n{'design':<17}{'first call':<14}{'refunded once':>14}{'twice or more':>14}{'never':>7}{'checked':>9}{'repeated':>10}")
    for design in DESIGNS:
        for state in (True, False):
            rows = [results[design, state, i] for i in range(count)]
            sent = [len(service.refunds) for service, _ in rows]
            print(f"{design:<17}{'went through' if state else 'was lost':<14}{sent.count(1):>14}{sum(n > 1 for n in sent):>14}{sent.count(0):>7}{sum(s.checked for s, _ in rows):>9}{sum(s.attempts > 1 for s, _ in rows):>10}")
            print("      " + rows[0][1].replace("\n", " ")[:200])
    repeated = [service.call_ids for service, _ in results.values() if service.attempts > 1]
    print(f"repeated calls that kept the id of the first call: {sum(len(set(ids)) < len(ids) for ids in repeated)} of {len(repeated)}")


if __name__ == "__main__":
    main()

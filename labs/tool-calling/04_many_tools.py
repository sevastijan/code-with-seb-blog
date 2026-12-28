"""How the number of tools, and how alike they are, changes tool selection.

200 tools are built from 20 business objects and 10 actions. 40 requests each have one right tool.
Setups: 10 tools picked at random, 10 tools for the same object, 50, 200, 200 behind a search tool,
200 cut down to 5 by a search on the user's message, the search tool with aliases in its index,
and 20 merged tools with an action parameter. Aliases are written by a model that sees only the tool
definitions, never the requests.
Usage: python 04_many_tools.py <model> [--errors]
"""
import json
import math
import random
import re
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

from client import chat

OBJECTS = {
    "invoice": "a bill sent to a customer", "order": "a customer's purchase in the shop", "customer": "a person or company that buys from us", "ticket": "a support case opened by a customer",
    "shipment": "a parcel on its way to a customer", "product": "an item in the shop catalogue", "employee": "a person who works for the company", "contract": "a signed agreement with a customer or supplier",
    "campaign": "a marketing campaign", "subscription": "a recurring plan of a customer", "payment": "money received from a customer", "refund": "money sent back to a customer",
    "stock_item": "the quantity of a product in the warehouse", "supplier": "a company that we buy from", "meeting": "a calendar event with participants", "document": "a file in the shared drive",
    "coupon": "a discount code", "review": "a customer's public opinion of a product", "lead": "a possible customer in the sales pipeline", "project": "internal work with a deadline",
}
ACTIONS = {
    "create": "Creates a new {o}", "get": "Returns the current data of one {o}", "search": "Finds every {o} that matches a filter", "update": "Changes fields of an existing {o}", "archive": "Moves a finished {o} to the archive, where it stays readable",
    "delete": "Removes a {o} permanently", "export": "Saves {o} data to a CSV file", "assign": "Makes an employee responsible for a {o}", "comment_on": "Adds an internal note to a {o}", "get_history_of": "Lists the past changes of a {o}: who changed what and when",
}
# The right tool and a request that does not repeat its name word for word.
REQUESTS = [
    ("create_coupon", "We need a code SPRING15 that takes 15 percent off, please set it up."), ("get_shipment", "Where is parcel 88213 right now?"),
    ("search_invoice", "Which bills over 5000 EUR did we send in November?"), ("update_customer", "Client 4471 has a new phone number: 600 200 300. Put it in their record."),
    ("archive_project", "Project 312 is finished. Put it away, but we still want to be able to read it."), ("delete_document", "Get rid of file 9921 for good, nobody may be able to open it again."),
    ("export_payment", "I need all the money we received from customers in a spreadsheet file."), ("assign_ticket", "Support case 5582 should be handled by Marta from now on."),
    ("comment_on_lead", "Leave a note for the team at prospect 771: they asked us to call back in March."), ("get_history_of_contract", "Who changed agreement 208 last month, and what did they change?"),
    ("create_meeting", "Put a call with the design team in the calendar for Friday at 10."), ("get_stock_item", "Open warehouse record 1180: how many units are left?"),
    ("search_employee", "Who works in the Gdansk office?"), ("update_product", "Change the catalogue price of item 6620 to 49 EUR."),
    ("archive_campaign", "The Black Friday promotion, number 44, is over. Move it out of the active list, but keep it readable."), ("delete_review", "Opinion 3307 is spam. Remove it for good."),
    ("export_supplier", "Give me a CSV with all the companies we buy from."), ("assign_lead", "Give prospect 815 to Tomek."),
    ("comment_on_order", "Add an internal remark to purchase 70231: the customer will collect it in person."), ("get_history_of_product", "When did the price of catalogue item 6620 change, and who changed it?"),
    ("create_refund", "Send 30 EUR back to the buyer of purchase 70418."), ("get_subscription", "Which plan is client plan 1290 on, and when does it renew?"),
    ("search_ticket", "Show me the support cases about broken zips that are still open."), ("update_meeting", "Move calendar event 555 from 10 to 11."),
    ("archive_contract", "Agreement 208 has ended. File it away so that we can still look at it."), ("delete_coupon", "Discount code SUMMER5 was a mistake. Erase it for good."),
    ("export_employee", "I need the staff list as a file for Excel."), ("assign_project", "Ola takes over project 318 from today."),
    ("comment_on_supplier", "Write down for the team that vendor 62 does not deliver on Mondays."), ("get_history_of_invoice", "Bill 2026/118 had a different total yesterday. Who edited it?"),
    ("create_lead", "Anna from Bakery Nova may want to buy from us. Add her to the sales pipeline."), ("get_payment", "Did transfer 90121 from the customer arrive, and for how much?"),
    ("search_review", "Find the one-star opinions about the blue backpack."), ("update_subscription", "Switch client plan 1290 from monthly to yearly."),
    ("archive_ticket", "Support case 5590 is solved. Take it off the board, but keep it for reference."), ("delete_lead", "Prospect 771 asked us to erase their data. Remove them permanently."),
    ("export_stock_item", "Save the warehouse quantities to a CSV."), ("assign_customer", "Client 4471 should have Piotr as their account manager."),
    ("comment_on_shipment", "Note on parcel 88213, for us only: the courier called twice."), ("get_history_of_order", "Someone changed the address on purchase 70231. Who was it and when?"),
]
SETUPS = ["10 random", "10 same object", "50", "200", "200, top 5 by message", "200, search tool", "200, search + aliases", "20 merged"]
SYSTEM = "You are the assistant of a company's back office. Handle the request with exactly one suitable tool call."


def definition(name):
    """Full definition of one of the 200 tools."""
    action, item = next((a, name[len(a) + 1:]) for a in ACTIONS if name.startswith(a + "_") and name[len(a) + 1:] in OBJECTS)
    label = item.replace("_", " ")
    properties = {"id": {"type": "string", "description": f"Number of the {label}, if the request names one"}, "details": {"type": "string", "description": "Everything else the request says: fields, filters, names, text"}}
    return {"type": "function", "function": {"name": name, "description": f"{ACTIONS[action].format(o=label)}. A {label} is {OBJECTS[item]}.", "parameters": {"type": "object", "properties": properties, "required": ["details"]}}}


CATALOG = {f"{action}_{item}": definition(f"{action}_{item}") for item in OBJECTS for action in ACTIONS}
MERGED = [{"type": "function", "function": {"name": item, "description": f"Works with one kind of record: {OBJECTS[item]}. Actions: " + "; ".join(f"{a}: {text.format(o=item.replace('_', ' '))}" for a, text in ACTIONS.items()) + ".",
           "parameters": {"type": "object", "properties": {"action": {"type": "string", "enum": list(ACTIONS)}, "id": {"type": "string"}, "details": {"type": "string", "description": "Everything else the request says"}}, "required": ["action", "details"]}}} for item in OBJECTS]
SEARCH = {"type": "function", "function": {"name": "search_tools", "description": "Searches the catalogue of about 200 back office tools by keywords and loads the 5 best matches. The tools are named action_object, for example update_invoice. Call it first, then call one of the tools it returns.",
          "parameters": {"type": "object", "properties": {"query": {"type": "string", "description": "Action and object in a few words"}}, "required": ["query"]}}}


def words(text):
    """Lower-case words with a crude plural cut."""
    return [word.rstrip("s") for word in re.findall(r"[a-z]+", text.lower())]


def aliases():
    """Other words for every object and action, from a model that does not see the requests."""
    prompt = ("Office workers call the same thing by different names. For every key below give up to 8 other words or short phrases that a colleague could use for it. "
              "Return only a JSON object that maps each key to a list of strings.\n\n" + json.dumps(OBJECTS | {key: text.replace("{o}", "record") for key, text in ACTIONS.items()}, indent=1))
    text = chat("openai/gpt-6-luna", [{"role": "user", "content": prompt}], max_tokens=8000, response_format={"type": "json_object"})["text"]
    return json.loads(text)


class Index:
    """BM25 over names and descriptions (k1 = 1.5, b = 0.75), with optional extra words per tool."""

    def __init__(self, extra=None):
        self.docs = {}
        for name, tool in CATALOG.items():
            item = next(item for item in OBJECTS if name.endswith("_" + item))
            more = " ".join(extra[item] + extra[name[: -len(item) - 1]]) if extra else ""
            self.docs[name] = Counter(words(f"{name.replace('_', ' ')} {tool['function']['description']} {more}"))
        self.average = sum(sum(doc.values()) for doc in self.docs.values()) / len(self.docs)

    def search(self, query, top=5):
        """Returns the names of the best matches."""
        scores = Counter()
        for word in set(words(query)):
            hits = [name for name, doc in self.docs.items() if doc[word]]
            idf = math.log(1 + (len(self.docs) - len(hits) + 0.5) / (len(hits) + 0.5))
            for name in hits:
                count = self.docs[name][word]
                scores[name] += idf * count * 2.5 / (count + 1.5 * (0.25 + 0.75 * sum(self.docs[name].values()) / self.average))
        return [name for name, _ in sorted(scores.items(), key=lambda pair: (-pair[1], pair[0]))[:top]]


PLAIN = Index()
ALIASED = Index(aliases())


def toolset(setup, right, text):
    """Names of the tools that the model sees."""
    rng = random.Random(right)
    if setup == "10 same object":
        item = next(item for item in OBJECTS if right.endswith("_" + item))
        names = [f"{action}_{item}" for action in ACTIONS]
    elif setup.startswith("200, top 5"):
        names = PLAIN.search(text)
    elif setup == "200":
        names = list(CATALOG)
    else:
        names = [right] + rng.sample([name for name in CATALOG if name != right], int(setup.split()[0]) - 1)
    rng.shuffle(names)
    return names


def play(model, setup, right, text):
    """Returns the chosen tool, whether it was visible, prompt tokens, cost and seconds."""
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": text}]
    visible = None
    if setup.startswith("200, search"):
        index = ALIASED if "aliases" in setup else PLAIN
        tools, visible, tokens, cost, seconds, queries = [SEARCH], [], 0, 0, 0, []
        for _ in range(5):
            reply = chat(model, messages, tools=tools, max_tokens=3000)
            tokens, cost, seconds = tokens + reply["prompt_tokens"], cost + reply["cost"], seconds + reply["seconds"]
            calls = reply["message"].get("tool_calls") or []
            if not calls or calls[0]["function"]["name"] != "search_tools":
                return (calls[0]["function"]["name"] if calls else "no call"), right in visible, tokens, cost, seconds, queries
            messages.append({key: value for key, value in reply["message"].items() if key in ("role", "content", "tool_calls", "reasoning_details")})
            for call in calls:
                try:
                    query = str(json.loads(call["function"]["arguments"]).get("query", ""))
                except json.JSONDecodeError:
                    query = ""
                found = index.search(query)
                queries.append(query)
                visible += [name for name in found if name not in visible]
                messages.append({"role": "tool", "tool_call_id": call["id"], "content": "Loaded: " + ", ".join(found)})
            tools = [SEARCH] + [CATALOG[name] for name in visible]
        return "only searched", right in visible, tokens, cost, seconds, queries
    names = [] if setup == "20 merged" else toolset(setup, right, text)
    reply = chat(model, messages, tools=MERGED if setup == "20 merged" else [CATALOG[name] for name in names], max_tokens=3000)
    calls = reply["message"].get("tool_calls") or []
    chosen = calls[0]["function"]["name"] if calls else "no call"
    if setup == "20 merged" and calls:
        try:
            chosen = f"{json.loads(calls[0]['function']['arguments']).get('action')}_{chosen}"
        except json.JSONDecodeError:
            chosen = "broken JSON"
    return chosen, setup == "20 merged" or right in names, reply["prompt_tokens"], reply["cost"], reply["seconds"], []


def main():
    model = sys.argv[1]
    jobs = [(setup, right, text) for setup in SETUPS for right, text in REQUESTS]
    with ThreadPoolExecutor(30) as pool:
        results = dict(zip([job[:2] for job in jobs], pool.map(lambda job: play(model, *job), jobs)))
    print(f"\n{model}, {len(REQUESTS)} requests\n{'tools':<24}{'right':>6}{'visible':>9}{'tokens in':>11}{'USD per 1000':>14}{'median s':>10}")
    for setup in SETUPS:
        rows = [(right, results[setup, right]) for right, _ in REQUESTS]
        n = len(rows)
        print(f"{setup:<24}{sum(right == row[0] for right, row in rows):>6}{sum(row[1] for _, row in rows):>9}{sum(row[2] for _, row in rows) / n:>11.0f}{sum(row[3] for _, row in rows) / n * 1000:>14.2f}{sorted(row[4] for _, row in rows)[n // 2]:>10.1f}")
        if "--errors" in sys.argv:
            for right, row in rows:
                if row[0] != right:
                    print(f"      {right} -> {row[0]}{'' if row[1] else ' (right tool not shown)'} {row[5]}")


if __name__ == "__main__":
    main()

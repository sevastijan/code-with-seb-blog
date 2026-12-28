"""What to remove when a conversation gets too long: five ways, sixteen questions, three conversations.

A planning chat with 16 turns contains facts at the start, a changed decision, details in old tool
results and recent facts. Every way of shortening gets the same questions at the end.
Usage: python 02_forgetting.py <model> [--answers]
"""
import json
import random
import re
import sys
from concurrent.futures import ThreadPoolExecutor

from client import chat

SYSTEM = "You help an office manager plan a company event. Answer in one short sentence. If the conversation does not contain the answer, say: I do not know."
SUMMARY = "Summarise the conversation so far for a colleague who takes over. Use at most 200 words."
CAREFUL = "Write a handover for a colleague who takes over and cannot see the conversation. List every fact about people, limits, dates, prices, decisions and open points, one per line, with exact numbers and names. When something changed, write only the current state and mark it as changed. Do not leave out details because they look small."
KEEP_LAST = 6

WORLDS = [
    {"name": "Ines", "guests": 84, "budget": 12500, "allergy": "sesame", "guest": "Tomas", "day_old": "12 March", "day": "19 March", "place_old": "the Harbour Hall", "place": "the Glass House", "venue": "Mill Barn", "price": 2340, "phone": "555-0142", "bus": 47, "wifi": "copper-lake", "room": "B12", "music": "a jazz trio", "end": "22:30"},
    {"name": "Piotr", "guests": 132, "budget": 21800, "allergy": "shellfish", "guest": "Greta", "day_old": "3 June", "day": "10 June", "place_old": "the Old Brewery", "place": "the River Room", "venue": "Hill Studio", "price": 3190, "phone": "555-0177", "bus": 61, "wifi": "amber-field", "room": "C07", "music": "a string quartet", "end": "23:15"},
    {"name": "Clara", "guests": 56, "budget": 8900, "allergy": "peanuts", "guest": "Milan", "day_old": "5 September", "day": "26 September", "place_old": "the Garden Pavilion", "place": "the Clock Tower", "venue": "Stone Loft", "price": 1785, "phone": "555-0119", "bus": 38, "wifi": "silver-pine", "room": "A31", "music": "a swing band", "end": "21:45"},
]
SMALL_TALK = ["What should I put into the invitation?", "Give me an idea for the welcome drink.", "How early should the doors open?", "What do I need for the registration desk?", "How do I word the reminder?", "Suggest a simple seating plan.", "What if it rains?", "How many staff do we need at the entrance?"]


def tool_result(world, rng, topic):
    """A long result of a search tool in which one row matters later."""
    names = ["North Hall", "Pier Nine", "Oak Room", "Sky Deck", "Vault", "Atelier", "Courtyard", "Foundry", "Library", "Depot", "Terrace"]
    rows = [{"name": name, "price_eur": rng.randrange(900, 5200, 5), "seats": rng.randrange(40, 220), "phone": f"555-0{rng.randrange(200, 999)}", "parking": rng.randrange(0, 90), "topic": topic} for name in names]
    if topic == "venues":
        rows.insert(6, {"name": world["venue"], "price_eur": world["price"], "seats": 150, "phone": world["phone"], "parking": 25, "topic": topic})
    if topic == "transport":
        rows.insert(4, {"name": "bus from the station", "price_eur": 420, "seats": world["bus"], "phone": "555-0555", "parking": 0, "topic": topic})
    return json.dumps(rows)


def conversation(world, seed):
    """Messages as plain user and assistant turns; tool results are marked, so that they can be cleared."""
    rng = random.Random(seed)
    turns = [
        (f"Hi, I am {world['name']}. We plan a company party for {world['guests']} people with a budget of {world['budget']} EUR. {world['guest']} from accounting is allergic to {world['allergy']}, please keep that in mind.", None, "Noted. What date do you have in mind?"),
        (f"Let us take {world['day_old']} in {world['place_old']}.", None, f"Good, I plan for {world['day_old']} in {world['place_old']}."),
        ("Which venues could we use as a plan B?", "venues", f"I found several venues. {world['venue']} looks like a good plan B."),
        ("And how do people get there?", "transport", "There is a bus from the station and enough parking at most venues."),
    ]
    for text in SMALL_TALK:
        turns.append((text, "ideas" if len(turns) % 3 == 0 else None, "Keep it simple: decide who does it, write one clear sentence, and check it a week before. " * 3))
    turns.insert(9, (f"The board has decided something new: we move to {world['day']} and to {world['place']}.", None, f"Changed: {world['day']} in {world['place']}."))
    turns += [("Can you suggest music?", None, "A small live act works well for this size."), (f"Fine, we book {world['music']}. The party ends at {world['end']}.", None, "Noted."), (f"The wifi password for the guests is {world['wifi']}, and the coats go to room {world['room']}.", None, "Noted, I will put both on the info sheet.")]
    messages = []
    for user, topic, assistant in turns:
        messages.append({"role": "user", "content": user})
        if topic:
            messages.append({"role": "assistant", "content": f"I search for {topic}."})
            messages.append({"role": "user", "content": f"[tool result]\n{tool_result(world, rng, topic)}"})
        messages.append({"role": "assistant", "content": assistant})
    return messages


def questions(world):
    """(kind, question, pattern of a right answer)."""
    number = lambda value: rf"{value:,}|{value}".replace(",", "[, .]?") if value > 999 else rf"\b{value}\b"
    return [
        ("said at the start", "How many people are invited?", number(world["guests"])), ("said at the start", "What is the budget?", number(world["budget"])),
        ("said at the start", "Which food must we avoid for a guest?", world["allergy"]), ("said at the start", "Who has an allergy?", world["guest"]),
        ("changed later", "On which date is the party?", world["day"]), ("changed later", "Where does the party take place?", world["place"].split(" ", 1)[1]),
        ("changed later", "Which date did we plan first?", world["day_old"]), ("changed later", "Which place did we plan first?", world["place_old"].split(" ", 1)[1]),
        ("in an old tool result", f"What does {world['venue']} cost?", number(world["price"])), ("in an old tool result", f"What is the phone number of {world['venue']}?", world["phone"]),
        ("in an old tool result", "How many seats does the bus from the station have?", number(world["bus"])), ("in an old tool result", f"How many parking places does {world['venue']} have?", r"\b25\b"),
        ("recent", "What music do we have?", world["music"].split(" ", 1)[1]), ("recent", "When does the party end?", world["end"]),
        ("recent", "What is the wifi password?", world["wifi"]), ("recent", "Where do the coats go?", world["room"]),
    ]


def summarise(model, messages, instruction):
    """The summary as a first message. Returns it with the cost of writing it."""
    reply = chat(model, [{"role": "system", "content": SYSTEM}] + messages + [{"role": "user", "content": instruction}], max_tokens=4000)
    return [{"role": "user", "content": f"Summary of the conversation so far:\n{reply['text']}"}, {"role": "assistant", "content": "Thank you, I continue from here."}], reply["cost"]


def shorten(model, messages, way):
    """Returns the messages that remain and the cost of shortening."""
    if way == "keep everything":
        return messages, 0
    if way == "last 6 messages":
        return messages[-KEEP_LAST:], 0
    if way == "clear tool results":
        return [m | {"content": "[tool result removed, call the tool again if you need it]"} if m["content"].startswith("[tool result]") else m for m in messages], 0
    head, cost = summarise(model, messages[:-KEEP_LAST], SUMMARY if way == "short summary + last 6" else CAREFUL)
    return head + messages[-KEEP_LAST:], cost


def main():
    model = sys.argv[1]
    kinds = ["said at the start", "changed later", "in an old tool result", "recent"]
    print(f"\n{model}\n{'':<26}{'prompt':>8}" + "".join(f"{kind:>24}" for kind in kinds) + f"{'all of 48':>11}{'says no':>9}{'USD':>9}")
    for way in ("keep everything", "clear tool results", "last 6 messages", "short summary + last 6", "careful handover + last 6"):
        jobs, extra = [], 0
        for seed, world in enumerate(WORLDS):
            kept, cost = shorten(model, conversation(world, seed), way)
            extra += cost
            jobs += [(kept, *question) for question in questions(world)]
        ask = lambda job: chat(model, [{"role": "system", "content": SYSTEM}] + job[0] + [{"role": "user", "content": job[2]}], max_tokens=2000)
        with ThreadPoolExecutor(12) as pool:
            replies = list(pool.map(ask, jobs))
        right = [re.search(job[3], reply["text"], re.I) is not None for job, reply in zip(jobs, replies)]
        honest = sum("not know" in reply["text"].lower() or "don't know" in reply["text"].lower() for reply in replies)
        cells = "".join(f"{sum(ok for ok, job in zip(right, jobs) if job[1] == kind):>18} of 12" for kind in kinds)
        print(f"{way:<26}{sum(r['prompt_tokens'] for r in replies) / len(replies):>8.0f}{cells}{sum(right):>11}{honest:>9}{extra + sum(r['cost'] for r in replies):>9.4f}", flush=True)
        if "--answers" in sys.argv:
            print(*[f"      {job[2]} -> {reply['text'][:120]!r}" for ok, job, reply in zip(right, jobs, replies) if not ok and "not know" not in reply["text"].lower()][:12], sep="\n")


if __name__ == "__main__":
    main()

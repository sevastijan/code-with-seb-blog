"""An order log of any length with the same planted facts, and 25 questions about them.

Only the amount of ordinary orders changes with the size, so a wrong answer comes from the length.
"""
import random
import re

FIRST = ["Marta", "Jonas", "Ewa", "Lukas", "Ines", "Piotr", "Clara", "Tomas", "Nadia", "Erik", "Sofia", "Milan", "Greta", "Adam", "Lena", "Oskar"]
LAST = ["Lindqvist", "Nowak", "Berger", "Costa", "Hansen", "Marek", "Keller", "Moreau", "Virtanen", "Rossi", "Duval", "Novak", "Larsen", "Weber", "Silva", "Kowal"]
CITIES = ["Gdynia", "Bergen", "Porto", "Graz", "Lyon", "Turku", "Aarhus", "Brno", "Ghent", "Malmo", "Leipzig", "Turin"]
ITEMS = ["city backpack", "leather wallet", "travel bag", "laptop sleeve", "belt", "weekend bag", "card holder", "gym bag"]
NOTES = ["ring twice", "leave with the reception", "call before delivery", "second floor", "blue gate", "no note", "deliver after 16:00", "use the side entrance"]
LOOKUP = {11801: ("green door behind the garage", r"green door"), 11802: ("ask for Mr Oyelaran", r"oyelaran"), 11803: ("code for the gate is 4417", r"4417"), 11804: ("only the left lift works", r"left lift"), 11805: ("the dog is called Pepper", r"pepper")}
REWORDED = {
    11811: ("handed to the bakery downstairs", "Which order was left at a shop that sells bread?"),
    11812: ("customer was at the hospital with a broken leg", "Which customer order mentions an injury?"),
    11813: ("box was used as a cat bed before the return", "Which order involves an animal sleeping in the packaging?"),
    11814: ("wrapped as a present for a retirement party", "Which order was a gift for somebody who stops working?"),
    11815: ("courier got lost in thick fog", "Which delivery was delayed by bad visibility?"),
}
MOVED = {11821: ("Birch Street 4", "Harbour Road 19"), 11822: ("Mill Lane 8", "Station Square 2"), 11823: ("Oak Avenue 31", "Chapel Hill 6"), 11824: ("Rose Court 12", "Canal View 27"), 11825: ("Kings Park 5", "Foundry Yard 14")}
COUNTS = {"lost": 12, "refused": 17, "damaged": 23, "on hold": 29, "returned": 36}
CUSTOMS = {"Bergen": [140, 85, 215], "Porto": [60, 330, 125], "Graz": [95, 270, 45], "Turku": [310, 75, 180], "Brno": [205, 155, 90]}


def line(rng, number, status=None, note=None, address=None, city=None, price=None):
    text = f"Order {number}: {rng.choice(FIRST)} {rng.choice(LAST)}, {city or rng.choice(CITIES)}, {rng.randrange(1, 5)} x {rng.choice(ITEMS)}, {price or rng.randrange(20, 400)} EUR, status {status or rng.choice(['delivered', 'sent', 'paid'])}, note: {note or rng.choice(NOTES)}"
    return text + (f", address {address}" if address else "") + "."


def make_log(orders, seed=3):
    """Returns the log with about `orders` ordinary lines around the planted ones."""
    rng = random.Random(seed)
    numbers = iter(rng.sample([n for n in range(20000, 99999)], orders + sum(COUNTS.values()) + 15))
    lines = [line(rng, next(numbers)) for _ in range(orders)]
    planted = [line(rng, n, note=note) for n, (note, _) in LOOKUP.items()]
    planted += [line(rng, n, note=note) for n, (note, _) in REWORDED.items()]
    planted += [line(rng, next(numbers), status=status) for status, count in COUNTS.items() for _ in range(count)]
    planted += [line(rng, next(numbers), status="in customs", city=city, price=price) for city, prices in CUSTOMS.items() for price in prices]
    for text in planted:
        lines.insert(rng.randrange(len(lines) + 1), text)
    for n, (old, new) in MOVED.items():
        lines.insert(rng.randrange(len(lines) // 2), line(rng, n, address=old))
        lines.insert(rng.randrange(len(lines) // 2 + 5, len(lines) + 1), f"Correction for order {n}: the customer has moved, the address is now {new}.")
    return lines


def make_questions():
    """List of (kind, question, check)."""
    found = lambda pattern: lambda answer: re.search(pattern, answer, re.I) is not None
    result = [("exact number", f"What is the note of order {n}?", found(pattern)) for n, (_, pattern) in LOOKUP.items()]
    result += [("other words", f"{question} Give the order number.", found(str(n))) for n, (_, question) in REWORDED.items()]
    result += [("corrected later", f"What is the delivery address of order {n}?", lambda a, old=old, new=new: found(re.escape(new))(a)) for n, (old, new) in MOVED.items()]
    result += [("counting", f"How many orders have the status '{status}'?", found(rf"(?<!\d){count}(?!\d)")) for status, count in COUNTS.items()]
    result += [("adding up", f"What is the total value in EUR of all orders from {city} with the status 'in customs'?", found(rf"(?<!\d){sum(prices)}(?!\d)")) for city, prices in CUSTOMS.items()]
    return result

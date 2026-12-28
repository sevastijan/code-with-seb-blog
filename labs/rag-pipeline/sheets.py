"""40 invented hotels with facts drawn at random. For every question we know if the sources contain the answer."""
import random
FACTS = {"pool": ("Is there a pool, and how long is it?", "The pool is {} metres long.", [12, 15, 18, 20, 25]), "breakfast": ("Until what time is breakfast served?", "Breakfast is served until {}.", ["9:30", "10:00", "10:30", "11:00", "11:30"]), "parking": ("How much does parking cost per night?", "Parking costs {} euros per night.", [8, 12, 15, 19, 24]), "dogs": ("How much does it cost to bring a dog?", "Dogs are welcome for {} euros per stay.", [10, 20, 25, 30, 40]), "checkin": ("From what time can I check in?", "Check-in starts at {}.", ["13:00", "14:00", "15:00", "16:00", "17:00"]), "beach": ("How far is the beach?", "The beach is {} metres away.", [150, 300, 450, 700, 900]), "rooms": ("How many rooms does it have?", "The hotel has {} rooms.", [14, 26, 38, 52, 74]), "bikes": ("What does it cost to rent a bike?", "Bikes can be rented for {} euros per day.", [7, 9, 11, 13, 16])}
NAMES = [a + " " + b for a in ("Hotel", "Villa", "Casa", "Pension") for b in ("Aurora", "Miramar", "Belvedere", "Luna", "Corallo", "Olivia", "Serena", "Adria", "Fiora", "Marina")]
r = random.Random(7); HOTELS = {}
for i, n in enumerate(NAMES): keys = r.sample(list(FACTS), 4); HOTELS[f"H{i + 11}"] = dict(name=n, facts={k: r.choice(FACTS[k][2]) for k in keys})
def text(i): h = HOTELS[i]; return f"{h['name']}. " + " ".join(FACTS[k][1].format(v) for k, v in h["facts"].items())
def questions(n, present, seed=1):
    r = random.Random(seed); out = []
    while len(out) < n:
        i = r.choice(list(HOTELS)); h = HOTELS[i]; k = r.choice([k for k in FACTS if (k in h["facts"]) == present]); others = [x for x in HOTELS if x != i and (k in HOTELS[x]["facts"])]; ids = [i] + r.sample(others, 4); r.shuffle(ids); out.append(dict(hotel=i, key=k, ids=ids, question=f"{h['name']}: {FACTS[k][0]}", right=str(h["facts"].get(k, ""))))
    return out

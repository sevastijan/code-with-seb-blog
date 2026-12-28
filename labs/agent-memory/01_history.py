"""A fact from the start of a long conversation. Last messages only, everything, or a short list of saved facts."""
import random, time, unicodedata
from small import reply; from facts import FACTS
TALK = [("How do I boil an egg?", "Put it into boiling water for eight minutes, then into cold water."), ("What is a good book about Rome?", "SPQR by Mary Beard is a popular choice."), ("How far is the moon?", "About 384,000 kilometres on average."), ("Can you explain inflation?", "Prices rise over time, so the same money buys less."), ("How do I remove a wine stain?", "Use cold water and salt first, then wash it."), ("What is the capital of Peru?", "The capital of Peru is Lima."), ("How long should I sleep?", "Most adults need seven to nine hours."), ("What does HTTP 404 mean?", "The server did not find the page."), ("How do I sharpen a knife?", "Use a whetstone at a steady angle of about 20 degrees."), ("What is a leap year?", "A year with 366 days, usually every fourth year.")]
SYSTEM = "You are a personal assistant. Answer in one short sentence. If you do not know something about the user, say that you do not know."
def talk(i, turns=30):
    r = random.Random(i); out = [("user", FACTS[i][1]), ("assistant", "Thank you, I will remember that.")]
    for _ in range(turns): q, a = r.choice(TALK); out += [("user", q), ("assistant", a)]
    return [{"role": a, "content": b} for a, b in out]
plain = lambda t: unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()
for label in ("last 12 messages", "whole conversation", "saved facts, last 12 messages"):
    s = time.time(); right = unsure = size = 0
    for i, f in enumerate(FACTS):
        m = talk(i); sys = SYSTEM
        if label.startswith("saved"): sys += "\nWhat you know about the user:\n" + "\n".join("- " + x[1] for x in FACTS)
        a, n = reply([{"role": "system", "content": sys}] + (m if label.startswith("whole") else m[-12:]) + [{"role": "user", "content": f[3]}]); right += f[4].lower() in plain(a); unsure += any(w in a.lower() for w in ("not know", "n't know", "no information", "not sure", "not have")); size += n
        if i < 2: print("   ", f[3], "->", a[:90])
    print(f"{label:32} right {right:2} of 24, says it does not know {unsure:2}, tokens per question {size / 24:.0f}, {time.time() - s:.0f} s", flush=True)

"""Every fact changes once. The memory keeps both notes, or both with a date, or only the current one."""
import random, unicodedata
from small import reply; from facts import FACTS
SYSTEM = "You are a personal assistant. Answer in one short sentence.\nToday is 2026-12-28. What you know about the user:\n"
def test(label, notes):
    new = old = 0
    for i, f in enumerate(FACTS): a = reply([{"role": "system", "content": SYSTEM + "\n".join("- " + n for n in notes(random.Random(i)))}, {"role": "user", "content": f[3]}])[0]; a = unicodedata.normalize('NFKD', a).encode('ascii', 'ignore').decode().lower(); n, o = f[5].lower() in a, f[4].lower() in a; new += n and not o; old += o and not n
    print(f"{label:46} current value {new:2} of 24, old value {old:2}, both or neither {24 - new - old:2}", flush=True)
def mixed(r, date=False): x = [(f"2026-0{r.randint(1, 5)}-1{r.randint(0, 9)}: " if date else "") + f[1] for f in FACTS] + [(f"2026-1{r.randint(0, 1)}-1{r.randint(0, 9)}: " if date else "") + f[2] for f in FACTS]; r.shuffle(x); return x
test("both notes, in the order of the conversation", lambda r: [f[1] for f in FACTS] + [f[2] for f in FACTS]); test("both notes, in random order (as from a search)", mixed); test("both notes with a date, in random order", lambda r: mixed(r, True)); test("both notes with a date, sorted by date", lambda r: sorted(mixed(r, True))); test("only the current note", lambda r: [f[2] for f in FACTS])

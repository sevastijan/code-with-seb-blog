"""The same table in four text forms. Can the small model read it, also where a cell is empty?"""
import random, re
from small import reply
C = ["Poland", "Germany", "Spain", "Norway", "Italy", "France", "Austria", "Latvia", "Greece", "Ireland", "Sweden", "Portugal"]; H = ["Standard", "Express", "Free from"]
def table(seed): r = random.Random(seed); return {c: [f"{r.randint(3, 15)} EUR", "" if r.random() < .35 else f"{r.randint(16, 39)} EUR", f"{r.randint(4, 12)}0 EUR"] for c in C}
FORMS = {"plain text, as from the PDF": lambda t: "Country Standard Express Free from\n" + "\n".join(" ".join([c] + [x for x in v if x]) for c, v in t.items()), "Markdown, empty cells empty": lambda t: "| Country | Standard | Express | Free from |\n|---|---|---|---|\n" + "\n".join(f"| {c} | " + " | ".join(v) + " |" for c, v in t.items()), "Markdown, 'not available'": lambda t: "| Country | Standard | Express | Free from |\n|---|---|---|---|\n" + "\n".join(f"| {c} | " + " | ".join(x or "not available" for x in v) + " |" for c, v in t.items()), "one sentence per row": lambda t: "\n".join(f"Shipping to {c}: standard {v[0]}, express {v[1] or 'not available'}, free from {v[2]}." for c, v in t.items())}
log = []
v2 = lambda v: v[2].split()[0]
for name, form in FORMS.items():
    full = empty = nf = ne = free = 0; ex = ""
    for seed in range(1, 13):
        t = table(seed)
        for c in [x for x in C if not t[x][1]] + [x for x in C if t[x][1]][:3]:
            a, _ = reply([{"role": "system", "content": "Answer in one short sentence. Use only the source. If a value is missing, write: NOT AVAILABLE"}, {"role": "user", "content": "Shipping costs\n" + form(t) + f"\n\nQuestion: What does express shipping to {c} cost?"}], 40); v = t[c][1]
            log.append((name, c, t[c], a))
            if v: nf += 1; full += bool(re.search(rf"\b{v.split()[0]}\b", a))
            else: ne += 1; good = bool(re.search(r"not (available|specified|provided|listed)|n't", a, re.I)) and not re.search(r"\d", a); empty += good; free += v2(t[c]) in a; ex = ex or ("" if good else f"{c} {t[c]} -> {a}")
    print(f"{name:32} filled cells right {full:2} of {nf}   empty cells recognised {empty:2} of {ne}  gives the 'free from' amount {free}   {ex}", flush=True)

import collections, json
json.dump(log, open("tables.json", "w"))

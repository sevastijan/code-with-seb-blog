"""What a repair does: errors before and after, and how much of the text stays the same."""
import collections
from importlib import import_module
from small import *
m1 = import_module("01_review"); check, ask, ITEMS = m1.check, m1.ask, m1.ITEMS; reset(3); before, after, fixed, new, same, n, shown = collections.Counter(), collections.Counter(), 0, 0, 0, 0, 0
kind = lambda e: ["sentences" if "sentences" in x else "length" if "at most" in x else "missing word" if "missing" in x else "forbidden" for x in e]
for i, a, b in ITEMS:
    for _ in range(4):
        m = ask(i, a, b); t = reply(m); e = check(t, a, b)
        if not e: continue
        u = reply(m + [{"role": "assistant", "content": t}, {"role": "user", "content": "Problems:\n" + "\n".join(e) + "\nWrite the text again. Reply only with the text."}]); f = check(u, a, b); n += 1; before.update(kind(e)); after.update(kind(f)); fixed += not f; same += u == t; new += bool(set(kind(f)) - set(kind(e)))
        if shown < 5: shown += 1; print("-", t, "\n   ", e, "\n   ->", u, "\n   ", f)
print(f"{n} texts with an error; after one repair {fixed} are right, {same} are unchanged word for word, {new} have a new kind of error; before {dict(before)}, after {dict(after)}")

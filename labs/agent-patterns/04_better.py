"""Two changes after the first results: repairs that do not show the old text, and one tool in place of a chain."""
import re, time
from importlib import import_module
import small; from small import *
A, B = import_module("01_review"), import_module("02_plan"); ok = calls = n = 0; reset(1)
for i, a, b in A.ITEMS:
    for _ in range(4):
        m = A.ask(i, a, b); t = reply(m)
        for _ in range(2):
            e = A.check(t, a, b)
            if not e: break
            t = reply([m[0], {"role": "user", "content": m[1]["content"] + "\nAn earlier text was rejected: " + " ".join(e) + (" Do not say what the product is good for. Describe only material, size and functions." if "allowed" in e[-1] else "")}])
        ok += not A.check(t, a, b); n += 1
print(f"new attempt with the reason and a concrete instruction, without the old text: {ok} of {n}, calls {used['calls'] / n:.1f}, tokens read {used['read'] / n:.0f}", flush=True)
old = B.call; B.TOOLS[-1] = B.fn("get_delivery_days", "Delivery time of an item in days, from its supplier.", "item", "Name of the item"); B.call = lambda name, a: (old("get_delivery_days", {"x": old("get_supplier", a)}) if name == "get_delivery_days" else old(name, a)); B.PLAN = B.PLAN.replace("get_delivery_days(supplier)", "get_delivery_days(item)").replace("get_supplier(bed)\nget_delivery_days($2)", "get_delivery_days(bed)").replace("Use $1 for the result of line 1, $2 for the result of line 2.\n", "")
for name, f in (("loop", B.loop), ("plan first", B.plan)):
    for kind in ("a chain", "chain and fact"):
        reset(1); r = n = 0
        for i in range(6):
            for _ in range(3): q, need = B.KINDS[kind](i); a, p = f(q); r += all(re.search(rf"\b{x}\b", a) for x in need); n += 1
        print(f"one tool for the chain, {name:10} {kind:15} right {r} of {n}  calls {used['calls'] / n:.1f}  tokens read {used['read'] / n:.0f}", flush=True)

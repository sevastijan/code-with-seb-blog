"""Runs every case 20 times with two prompts, and saves what happened. About eight minutes."""
import json, sys, time
from agent import *; from cases import CASES
BETTER = PROMPT + " Always call a tool before you answer a question about an order or an item. If you know only the item, call list_orders first and then get_order. If a tool returns an error, say that you could not find it."
with open("runs.jsonl", "w") as f:
    for label, prompt in (("first", PROMPT), ("second", BETTER)):
        s = time.time()
        for n, (q, ok, way) in CASES.items():
            for i in range(20): r = run(q, i, prompt=prompt); f.write(json.dumps(dict(prompt=label, case=n, run=i, result=bool(ok(r)), way=bool(way(r)), steps=len(r["path"]), path=r["path"], answer=r["answer"], done=r["done"])) + "\n"); f.flush()
        print(label, f"{time.time() - s:.0f} s", flush=True)

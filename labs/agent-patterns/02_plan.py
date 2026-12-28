"""Questions that need one to three facts, or a chain. A loop that decides step by step, or a plan first that code carries out."""
import json, random, re, sys, time
from small import *
R = random.Random(4); GOODS = {n: dict(price=R.randint(11, 99), stock=R.randint(2, 80), supplier=R.choice(["Norda", "Velmo", "Kasto", "Brill"])) for n in ("lamp", "desk", "chair", "shelf", "mirror", "carpet")}; DAYS = {"Norda": 3, "Velmo": 8, "Kasto": 12, "Brill": 5}
def fn(n, d, p, pd): return {"type": "function", "function": {"name": n, "description": d, "parameters": {"type": "object", "properties": {p: {"type": "string", "description": pd}}, "required": [p]}}}
TOOLS = [fn("get_price", "Price of an item in euros.", "item", "Name of the item"), fn("get_stock", "How many pieces of an item are in stock.", "item", "Name of the item"), fn("get_supplier", "Name of the supplier of an item.", "item", "Name of the item"), fn("get_delivery_days", "Delivery time of a supplier in days.", "supplier", "Name of the supplier")]
def call(n, a):
    v = str(next(iter(a.values()), "")) if a else ""
    if n == "get_delivery_days": return DAYS.get(v.capitalize(), "unknown supplier")
    k = {"get_price": "price", "get_stock": "stock", "get_supplier": "supplier"}.get(n); return GOODS[v.lower()][k] if k and v.lower() in GOODS else "unknown item"
def loop(q):
    m = [{"role": "system", "content": "Use the tools to find facts. When you know everything, answer in one short sentence."}, {"role": "user", "content": q}]; path = []
    for _ in range(8):
        o = reply(m, tools=TOOLS); c = re.findall(r"<tool_call>\s*(\{.*?\})\s*</tool_call>", o, re.S)
        if not c: return o, path
        m.append({"role": "assistant", "content": o})
        for x in c:
            try: x = json.loads(x); r = call(x["name"], x.get("arguments")); path.append((x["name"], x.get("arguments")))
            except Exception: r = "invalid call"
            m.append({"role": "tool", "content": json.dumps(r)})
    return "", path
PLAN = """Write a plan with tool calls, one per line, nothing else. The tools:
get_price(item)
get_stock(item)
get_supplier(item)
get_delivery_days(supplier)
Use $1 for the result of line 1, $2 for the result of line 2.
Example question: What does the sofa cost, and how long does the supplier of the bed need?
get_price(sofa)
get_supplier(bed)
get_delivery_days($2)"""
def plan(q):
    o = reply([{"role": "system", "content": PLAN}, {"role": "user", "content": q}]); res, path, notes = [], [], []
    for n, a in re.findall(r"(get_\w+)\(([^)]*)\)", o)[:8]:
        a = re.sub(r"\$(\d+)", lambda z: str(res[int(z[1]) - 1]) if 0 < int(z[1]) <= len(res) else "?", a.strip(" '\"")); v = call(n, {"x": a}); res.append(v); path.append((n, a)); notes.append(f"{n}({a}) = {v}")
    return reply([{"role": "system", "content": "Answer the question in one short sentence. Use only these facts:\n" + "\n".join(notes)}, {"role": "user", "content": q}]), path
G = list(GOODS); g = lambda i, k: str(GOODS[G[i % 6]][k]); d = lambda i: str(DAYS[g(i, "supplier")])
KINDS = {"one fact": lambda i: (f"What does the {G[i]} cost?", [g(i, "price")]), "two facts": lambda i: (f"What does the {G[i]} cost, and how many pieces of it are in stock?", [g(i, "price"), g(i, "stock")]), "three items": lambda i: (f"What do the {G[i]}, the {G[(i + 1) % 6]} and the {G[(i + 2) % 6]} cost?", [g(i, "price"), g(i + 1, "price"), g(i + 2, "price")]), "a chain": lambda i: (f"How many days does the supplier of the {G[i]} need for a delivery?", [d(i)]), "chain and fact": lambda i: (f"How many pieces of the {G[i]} are in stock, and how many days does its supplier need for a delivery?", [g(i, "stock"), d(i)])}
if __name__ == "__main__":
    for name, f in (("loop", loop), ("plan first", plan)):
        for kind, make in KINDS.items():
            s = time.time(); reset(1); ok = n = 0; ex = ""
            for i in range(6):
                for _ in range(3): q, need = make(i); a, path = f(q); r = all(re.search(rf"\b{x}\b", a) for x in need); ok += r; n += 1; ex = ex or ("" if r else f"{path} -> {a[:110]}")
            print(f"{name:10} {kind:15} right {ok:2} of {n}  calls {used['calls'] / n:.1f}  tokens read {used['read'] / n:5.0f} written {used['written'] / n:3.0f}  {(time.time() - s) / n:.1f} s   {ex}", flush=True)

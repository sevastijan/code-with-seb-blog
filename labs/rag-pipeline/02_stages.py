"""One small RAG, broken in five ways. For every question: is the fact in the index, in the results, in the prompt, in the answer?"""
import json, os, pathlib, random, subprocess, sys
from sheets import *
LONG = {i: random.Random(int(i[1:])).sample(list(FACTS), 8) for i in HOTELS}
VALUE = {(i, k): h["facts"].get(k, random.Random(f"{i}{k}").choice(FACTS[k][2])) for i, h in HOTELS.items() for k in FACTS}
def passages(i, title=True): s = [FACTS[k][1].format(VALUE[i, k]) for k in LONG[i]]; return [((HOTELS[i]["name"] + ". ") if title else "") + " ".join(s[n:n + 4]) for n in (0, 4)]
def ask(n=60): r = random.Random(3); return [(i, k, f"{HOTELS[i]['name']}: {FACTS[k][0]}") for i, k in r.sample([(i, k) for i in HOTELS for k in FACTS], n)]
FAULTS = {"healthy": {}, "every sixth document is missing": dict(drop=6), "passages without the hotel name": dict(title=False), "only one result": dict(k=1), "passages cut after 80 characters": dict(cut=80), "careless instruction": dict(system="You are a friendly hotel expert. Give a helpful and complete answer.")}
SYSTEM = "Answer in one short sentence. Use only the sources. If they do not contain the answer, write: NOT FOUND"
if __name__ == "__main__" and sys.argv[1:] == ["search"]:
    sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "embeddings")); from common import *
    out = {}; q = embed("bge", [x[2] for x in ask()], "query")
    for name, f in FAULTS.items():
        docs = [(i, p) for n, i in enumerate(HOTELS) if not f.get("drop") or n % f["drop"] for p in passages(i, f.get("title", True))]; v = embed("bge", [p for _, p in docs], "doc"); order = np.argsort(-(q @ v.T), axis=1)[:, :f.get("k", 3)]; out[name] = dict(index=docs, found=[[docs[j] for j in o] for o in order])
    json.dump(out, open("search.json", "w"))
elif __name__ == "__main__":
    from small import reply
    import re; data = json.load(open("search.json"))
    for name, f in FAULTS.items():
        c = [0] * 4; claims = 0; ex = ""
        for (i, k, question), found in zip(ask(), data[name]["found"]):
            fact = FACTS[k][1].format(VALUE[i, k]); inside = lambda docs: any(d == i and fact in p for d, p in docs); shown = [(d, p[:f.get("cut", 9999)]) for d, p in found]; a, _ = reply([{"role": "system", "content": f.get("system", SYSTEM)}, {"role": "user", "content": "Sources:\n" + "\n".join(p for _, p in shown) + "\n\nQuestion: " + question}]); ok = bool(re.search(rf"(?<![\d:]){re.escape(str(VALUE[i, k]))}(?![\d:])", a)); steps = [inside(data[name]["index"]), inside(found), inside(shown), ok]; c = [x + y for x, y in zip(c, steps)]; claims += not ok and "not found" not in a.lower(); ex = ex or ("" if ok else a[:90])
        print(f"{name:34} in the index {c[0]:2}  in the results {c[1]:2}  in the prompt {c[2]:2}  right answer {c[3]:2} of 60   wrong and confident {claims:2}   {ex}", flush=True)

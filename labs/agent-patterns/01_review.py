"""A short text with four rules that code can check. One attempt, a review by the same model, a review by code, or new attempts."""
import random, re, time
from small import *
ITEMS = [("desk lamp", "aluminium", "dimmer"), ("backpack", "waterproof", "laptop"), ("coffee grinder", "steel", "quiet"), ("garden chair", "folding", "oak"), ("running shoe", "light", "reflective"), ("water bottle", "insulated", "litre"), ("desk", "adjustable", "cable"), ("tent", "two", "pegs"), ("headphones", "wireless", "battery"), ("kettle", "glass", "temperature"), ("bike light", "rechargeable", "clip"), ("notebook", "dotted", "recycled"), ("umbrella", "windproof", "compact"), ("pillow", "washable", "foam"), ("toaster", "wide", "crumb")]
def check(t, a, b):
    s = [x for x in re.split(r"(?<=[.!?])\s+", t.strip()) if x]; w = len(t.split()); e = []
    if len(s) != 3: e.append(f"The text has {len(s)} sentences, but it must have exactly 3.")
    if w > 35: e.append(f"The text has {w} words, but at most 35 are allowed.")
    e += [f"The word '{x}' is missing." for x in (a, b) if x.lower() not in t.lower()]
    if re.search(r"\b(perfect|ideal)\b", t, re.I): e.append("The words 'perfect' and 'ideal' are not allowed.")
    return e
def ask(i, a, b): return [{"role": "system", "content": "You write product texts. Reply only with the text."}, {"role": "user", "content": f"Write a text about this product: {i}. Rules: exactly 3 sentences, at most 35 words, use the words '{a}' and '{b}', do not use the words 'perfect' or 'ideal'."}]
def one(m, x): return reply(m)
def self_review(m, x, rounds=1):
    t = reply(m); r = reply([{"role": "user", "content": m[1]["content"] + f"\n\nA colleague wrote this text:\n{t}\n\nCheck every rule. If all rules are followed, reply only with OK. Otherwise list the problems."}])
    return t if r.upper().startswith("OK") else reply(m + [{"role": "assistant", "content": t}, {"role": "user", "content": "A reviewer found these problems:\n" + r + "\nWrite the text again. Reply only with the text."}])
def code_review(m, x):
    t = reply(m)
    for _ in range(2):
        e = check(t, *x)
        if not e: break
        t = reply(m + [{"role": "assistant", "content": t}, {"role": "user", "content": "Problems:\n" + "\n".join(e) + "\nWrite the text again. Reply only with the text."}])
    return t
def again(m, x):
    for _ in range(3):
        t = reply(m)
        if not check(t, *x): break
    return t
if __name__ == "__main__":
    for name, f in (("one attempt", one), ("review by the same model", self_review), ("review by code, up to 2 repairs", code_review), ("code checks, up to 3 new attempts", again)):
        s = time.time(); reset(1); ok = 0; n = 0; first = 0
        for i, a, b in ITEMS:
            for _ in range(4): t = f(ask(i, a, b), (a, b)); ok += not check(t, a, b); n += 1
        print(f"{name:36} follows all rules {ok:2} of {n}  calls {used['calls'] / n:.1f}  tokens read {used['read'] / n:4.0f} written {used['written'] / n:3.0f}  {(time.time() - s) / n:.1f} s", flush=True)
    reset(2); good = bad = alarm = miss = 0
    for i, a, b in ITEMS:
        for _ in range(4):
            m = ask(i, a, b); t = reply(m); e = check(t, a, b); r = reply([{"role": "user", "content": m[1]["content"] + f"\n\nA colleague wrote this text:\n{t}\n\nCheck every rule. If all rules are followed, reply only with OK. Otherwise list the problems."}]); says = r.upper().startswith("OK"); good += not e; bad += bool(e); alarm += (not e) and not says; miss += bool(e) and says
    print(f"the model as reviewer: {good} good texts, {alarm} of them criticised; {bad} texts with an error, {miss} of them accepted")

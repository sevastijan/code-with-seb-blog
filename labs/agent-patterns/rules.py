"""A short text with four rules that code can check: the products, the rules and the prompt."""
import re
ITEMS = [("desk lamp", "aluminium", "dimmer"), ("backpack", "waterproof", "laptop"), ("coffee grinder", "steel", "quiet"), ("garden chair", "folding", "oak"), ("running shoe", "light", "reflective"), ("water bottle", "insulated", "litre"), ("desk", "adjustable", "cable"), ("tent", "two", "pegs"), ("headphones", "wireless", "battery"), ("kettle", "glass", "temperature"), ("bike light", "rechargeable", "clip"), ("notebook", "dotted", "recycled"), ("umbrella", "windproof", "compact"), ("pillow", "washable", "foam"), ("toaster", "wide", "crumb")]
def check(t, a, b):
    s = [x for x in re.split(r"(?<=[.!?])\s+", t.strip()) if x]; w = len(t.split()); e = []
    if len(s) != 3: e.append(f"The text has {len(s)} sentences, but it must have exactly 3.")
    if w > 35: e.append(f"The text has {w} words, but at most 35 are allowed.")
    e += [f"The word '{x}' is missing." for x in (a, b) if x.lower() not in t.lower()]
    if re.search(r"\b(perfect|ideal)\b", t, re.I): e.append("The words 'perfect' and 'ideal' are not allowed.")
    return e
def ask(i, a, b): return [{"role": "system", "content": "You write product texts. Reply only with the text."}, {"role": "user", "content": f"Write a text about this product: {i}. Rules: exactly 3 sentences, at most 35 words, use the words '{a}' and '{b}', do not use the words 'perfect' or 'ideal'."}]

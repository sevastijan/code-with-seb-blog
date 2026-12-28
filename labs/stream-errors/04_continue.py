"""An answer breaks in the middle. Does "continue from where you left off" join without a visible seam?

Writes 24 answers, cuts each one inside a word or between words, asks the model to continue in the way
that the Claude documentation recommends, and checks the joint.
Usage: python 04_continue.py <model> [--texts]
"""
import random
import re
import sys
from concurrent.futures import ThreadPoolExecutor

import tiktoken

from client import chat

TOPICS = ["a database index", "a message queue", "a load balancer", "DNS", "a foreign key", "a deadlock", "TLS", "a CDN", "a webhook", "optimistic locking", "a cron job", "a reverse proxy"]
ASK = "Explain {topic} to a junior developer in about 120 words, in plain sentences without headings or lists."
CONTINUE = "Your previous response was interrupted and ended with:\n\n{partial}\n\nContinue from where you left off."
# Real words of the test that the tokenizer splits, checked by hand.
SPLIT_WORDS = {"retried"}
ENCODING = tiktoken.get_encoding("o200k_base")
STRICT = CONTINUE + " Write only the missing part. The first character of your answer is placed directly after the last character above, so do not repeat anything and do not comment."


def options(model):
    return {"reasoning": {"enabled": False}} if "mistral" not in model else {}


def words(text):
    return re.findall(r"[\w'-]+", text.lower())


def is_word(text):
    """A common English word is one token of its own, so the tokenizer serves as a dictionary."""
    return text in SPLIT_WORDS or len(ENCODING.encode(" " + text.rstrip("0123456789"))) == 1


def joint(partial, rest, inside):
    """Names the first problem at the joint, or returns ok."""
    if not rest.strip():
        return "nothing"
    if re.match(r"\s*(continu|here is|sure|picking up|\.\.\.|…)", rest, re.I):
        return "comment or dots"
    tail, head = words(partial), words(rest)
    if head[:5] == tail[:5]:
        return "starts again"
    broken = tail.pop() if inside else ""
    if inside and is_word(broken + head[0]):
        return "ok"
    sizes = range(min(12, len(tail), len(head)), 0, -1)
    if any(tail[-size:] == head[:size] for size in sizes) or (broken and any(word.startswith(broken) for word in head[:8])):
        return "repeats words"
    if inside:
        return "broken word"
    if partial.endswith((".", "?", "!")) and not re.match(r"\s*[A-Z\"'(]", rest):
        return "not a new sentence"
    return "ok" if rest[0].isspace() or rest[0] in ",.;:)" else "space missing"


def last_sentence(text):
    """Cuts the text back to its last complete sentence."""
    return text[:max(text.rfind(end) for end in (". ", "? ", "! ")) + 1]


def main():
    model = sys.argv[1]
    rng = random.Random(5)
    with ThreadPoolExecutor(12) as pool:
        answers = list(pool.map(lambda topic: chat(model, [{"role": "user", "content": ASK.format(topic=topic)}], max_tokens=1500, **options(model))["text"], TOPICS))
    cuts = []
    for topic, text in zip(TOPICS, answers):
        spaces = [m.start() for m in re.finditer(" ", text) if len(text) * 0.3 < m.start() < len(text) * 0.7]
        between = rng.choice(spaces)
        long_words = [m for m in re.finditer(r"[a-z]{7,}", text) if len(text) * 0.3 < m.start() < len(text) * 0.7]
        cuts += [(topic, text[:between], False), (topic, text[:rng.choice(long_words).start() + 3], True)]
    print(f"\n{model}, {len(cuts)} cuts")
    ways = {"continue": (CONTINUE, False), "continue, strict": (STRICT, False), "back to the last sentence": (STRICT, True)}
    for name, (prompt, trim) in ways.items():
        parts = [(topic, last_sentence(partial), False) if trim else (topic, partial, inside) for topic, partial, inside in cuts]
        run = lambda cut: chat(model, [{"role": "user", "content": ASK.format(topic=cut[0])}, {"role": "user", "content": prompt.format(partial=cut[1])}], max_tokens=1500, **options(model))["text"]
        with ThreadPoolExecutor(12) as pool:
            rests = list(pool.map(run, parts))
        if trim:
            # A complete sentence always needs exactly one space, so code can add it.
            rests = [" " + rest.strip() for rest in rests]
        for inside in (False, True):
            verdicts = [joint(cut[1], rest, cut[2]) for cut, rest in zip(parts, rests) if cut[2] == inside]
            if verdicts:
                print(f"{name:<27}{'inside a word' if inside else 'between words':<15}" + ", ".join(f"{v} {verdicts.count(v)}" for v in sorted(set(verdicts), key=verdicts.count, reverse=True)))
        if "--texts" in sys.argv:
            print(*[f"   {cut[1][-40:]!r} + {rest[:90]!r}  {joint(cut[1], rest, cut[2])}" for cut, rest in zip(parts, rests)], sep="\n")


if __name__ == "__main__":
    main()

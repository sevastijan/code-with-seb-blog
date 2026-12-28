"""Checks the splitter printed in the articles against the same questions."""
from lab import *
from split_markdown import split_markdown
chunks, texts = [], []
for doc, text in DOCS.items():
    pos = 0
    for embed_text, chunk in split_markdown(text, 256, count):
        start = text.index(chunk, pos); pos = start + len(chunk); chunks.append((doc, start, pos)); texts.append(embed_text)
assert max(count(DOCS[d][a:b]) for d, a, b in chunks) <= 256
assert sum(b - a for _, a, b in chunks) == sum(len(t) for t in DOCS.values()), "text lost"
top5, budget = evaluate(chunks, QV @ embed(texts).T)
print("chunks", len(chunks), "hit@5", top5.mean().round(2), {b: v.mean().round(2) for b, v in budget.items()})

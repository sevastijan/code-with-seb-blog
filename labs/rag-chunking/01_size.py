from lab import *
print(len(QUESTIONS), "questions,", sum(count(t) for t in DOCS.values()), "tokens of docs")
for keyword in (False, True):
    print("--- keyword search (BM25)" if keyword else "--- vector search")
    for size in (64, 128, 256, 512, 1024): run(f"fixed {size}", fixed(size), keyword=keyword)

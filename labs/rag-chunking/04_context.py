from lab import *
def parents(chunks, size):
    """The section around each chunk, cut to `size` tokens where the section is longer."""
    big = list(by_section(size)); return [next(((d, a, b) for d, a, b in big if d == c[0] and a <= c[1] < b)) for c in chunks]
def neighbours(chunks):
    """Each chunk with the one before and after it."""
    return [(d, chunks[i-1][1] if i and chunks[i-1][0] == d else a, chunks[i+1][2] if i + 1 < len(chunks) and chunks[i+1][0] == d else b) for i, (d, a, b) in enumerate(chunks)]
for size in (128, 256):
    c = list(by_section(size))
    run(f"by section {size}", c); run(f"+ heading path", c, prefix=True); run(f"+ heading path (BM25)", c, prefix=True, keyword=True)
small = list(by_section(128))
for size in (512, 1024): run(f"128 + headings, return parent {size}", small, prefix=True, widen=parents(small, size))
run("128 + headings, return neighbours", small, prefix=True, widen=neighbours(small))
f = list(fixed(128)); run("fixed 128", f); run("fixed 128 + heading path", f, prefix=True)

from lab import *
def split_answers(chunks):
    """Share of answers that no single chunk contains whole."""
    chunks = list(chunks)
    return np.mean([not any(d == c[0] and c[1] <= a and b <= c[2] for d, a, b in spans for c in chunks) for _, spans in QUESTIONS])
for size, overlaps in ((128, (0, 16, 32, 64)), (256, (0, 32, 64, 128)), (512, (0, 64, 128))):
    for o in overlaps:
        print(f"answers cut in half: {split_answers(fixed(size, o)):.0%} ", end=""); run(f"fixed {size} overlap {o}", fixed(size, o))

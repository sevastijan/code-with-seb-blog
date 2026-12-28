"""When does a prompt cache pay off? Prices as multiples of normal input, random arrivals, no model.

The cache lives for a fixed time after its last use. Requests with the same beginning arrive at random.
Usage: python 02_break_even.py
"""
import math
import random

# Price of writing and lifetime in minutes, from the documentation of Claude and OpenAI (December 2026).
KINDS = {"Claude, 5 minutes": (1.25, 5), "OpenAI, 30 minutes": (1.25, 30), "Claude, 1 hour": (2.0, 60)}
READ = 0.1


def expected(rate, write, minutes, read=READ):
    """Average price of the shared part per request, for `rate` requests per hour."""
    hit = 1 - math.exp(-rate * minutes / 60)
    return hit * read + (1 - hit) * write


def simulate(rate, write, minutes, read=READ, requests=200_000, seed=1):
    """The same number from a simulation, as a check of the formula."""
    rng = random.Random(seed)
    return sum(read if rng.expovariate(rate) * 60 <= minutes else write for _ in range(requests)) / requests


def threshold(write, minutes, read=READ):
    """Requests per hour from which the cache is cheaper than no cache."""
    return -math.log(1 - (write - 1) / (write - read)) * 60 / minutes


def main():
    print("requests until the cache is cheaper, sent within the lifetime")
    for write in (1.25, 2.0, 2.5):
        print(f"  write {write}: request {next(n for n in range(1, 99) if write + READ * (n - 1) < n)}")
    print("\nprice of the shared part, no cache = 1.00\nrequests per hour " + "".join(f"{name:>20}" for name in KINDS))
    for rate in (0.5, 1, 2, 3, 5, 10, 20, 60):
        print(f"{rate:<18}" + "".join(f"{expected(rate, *kind):>20.2f}" for kind in KINDS.values()))
    print("simulated, 3/h    " + "".join(f"{simulate(3, *kind):>20.2f}" for kind in KINDS.values()))
    for name, kind in KINDS.items():
        print(f"{name}: pays off from {threshold(*kind):.1f} requests per hour, with reads at 0.05 from {threshold(*kind, read=0.05):.1f}")
    rate = 60 / 55 * math.log((2.0 - READ) / (1.25 - READ))
    print(f"Claude: 1 hour is cheaper than 5 minutes from {rate:.2f} requests per hour, when arrivals are random")


if __name__ == "__main__":
    main()

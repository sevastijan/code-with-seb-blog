"""Time one CPU task alone, and four of them in threads."""
import sys
import time
from concurrent.futures import ThreadPoolExecutor


def primes(limit: int) -> int:
    """Count primes below the limit by trial division."""
    count = 0
    for n in range(2, limit):
        d = 2
        while d * d <= n:
            if n % d == 0:
                break
            d += 1
        else:
            count += 1
    return count


def timed(action) -> float:
    """Return the best wall time of three runs, in seconds."""
    best = float("inf")
    for _ in range(3):
        start = time.perf_counter()
        action()
        best = min(best, time.perf_counter() - start)
    return best


def four():
    """Run the task four times, in four threads."""
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(primes, [LIMIT] * 4))


LIMIT = 200_000
gil = getattr(sys, "_is_gil_enabled", lambda: True)()
print(f"python {sys.version.split()[0]} GIL={gil} one={timed(lambda: primes(LIMIT)):.2f}s four threads={timed(four):.2f}s primes={primes(LIMIT)}")

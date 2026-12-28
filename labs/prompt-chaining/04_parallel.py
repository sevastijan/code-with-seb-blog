"""Sequential and parallel steps with a simulated model, so it runs offline in seconds.

Latency is log-normal with a heavy tail: median 2 s, p95 about 6 s, scaled down 100 times for the run.
Usage: python 04_parallel.py
"""
import asyncio
import math
import random
import statistics

SCALE = 0.01
SIGMA = math.log(3) / 1.645


def latency(rng):
    return 2 * math.exp(rng.gauss(0, SIGMA))


def quantiles(values):
    cut = statistics.quantiles(values, n=100)
    return f"{statistics.median(values):>8.1f}{cut[94]:>8.1f}{cut[98]:>8.1f}"


def fan_out(rng, rounds=20_000):
    print(f"Fan-out, seconds\n{'steps':>5}  {'sequential p50/p95/p99':<26}{'parallel p50/p95/p99':<26}{'chance that one step is slower than 6 s':>40}")
    for steps in (1, 3, 5, 10, 20):
        runs = [[latency(rng) for _ in range(steps)] for _ in range(rounds)]
        slow = sum(max(run) > 6 for run in runs) / rounds
        print(f"{steps:>5}  {quantiles([sum(r) for r in runs])}  {quantiles([max(r) for r in runs])}{slow:>40.0%}")


def first_k(rng, rounds=20_000):
    print("\nFive reviewers in parallel, how long until enough answered, seconds p50/p95/p99")
    runs = [sorted(latency(rng) for _ in range(5)) for _ in range(rounds)]
    for k in (3, 4, 5):
        print(f"  {k} of 5 {quantiles([r[k - 1] for r in runs])}")
    print("  5 of 5, each step repeated after 6 s without an answer")
    hedged = [max(min(first, 6 + latency(rng)) for first in run) for run in runs]
    print(f"         {quantiles(hedged)}")


class Model:
    """A model that sleeps, fails on request and counts finished (billed) calls."""

    def __init__(self):
        self.started = self.finished = 0

    async def call(self, seconds, fail=False):
        self.started += 1
        await asyncio.sleep(seconds * SCALE)
        if fail:
            raise RuntimeError("503")
        self.finished += 1
        return "ok"


async def failures():
    print("\nOne of five steps fails after 1 s, the others need 4 s")
    model = Model()
    try:
        await asyncio.gather(*(model.call(1 if i == 0 else 4, fail=i == 0) for i in range(5)))
    except RuntimeError:
        at_error = model.finished
        await asyncio.sleep(5 * SCALE)
        print(f"  gather:                    error raised, results kept 0, calls finished later in the background {model.finished - at_error}")
    model = Model()
    try:
        async with asyncio.TaskGroup() as group:
            for i in range(5):
                group.create_task(model.call(1 if i == 0 else 4, fail=i == 0))
    except* RuntimeError:
        await asyncio.sleep(5 * SCALE)
        print(f"  TaskGroup:                 error raised, results kept 0, calls finished later in the background {model.finished}")
    model = Model()
    results = await asyncio.gather(*(model.call(1 if i == 0 else 4, fail=i == 0) for i in range(5)), return_exceptions=True)
    print(f"  gather(return_exceptions): no error raised, results kept {sum(r == 'ok' for r in results)}, exceptions in the list {sum(isinstance(r, Exception) for r in results)}")


async def rate_limit():
    print("\n60 calls of 2 s against a provider that accepts 10 at a time and answers 429 above that")
    for limit in (None, 10):
        active = rejected = 0
        gate = asyncio.Semaphore(limit or 10_000)

        async def one():
            nonlocal active, rejected
            async with gate:
                if active >= 10:
                    rejected += 1
                    return
                active += 1
                try:
                    await asyncio.sleep(2 * SCALE)
                finally:
                    active -= 1

        start = asyncio.get_running_loop().time()
        await asyncio.gather(*(one() for _ in range(60)))
        took = (asyncio.get_running_loop().time() - start) / SCALE
        print(f"  {'no limit' if limit is None else 'semaphore of 10':<16} rejected {rejected:>2}, finished in {took:.0f} s")


async def run_steps(steps, *, gate, timeout=20.0, attempts=2):
    """Run named steps at the same time. Returns results and errors, and never loses a finished step.

    `steps` maps a name to a function that takes no arguments and returns a new coroutine.
    `gate` is a semaphore shared by the whole process.
    """
    results, errors = {}, {}

    async def one(name, start):
        for attempt in range(attempts):
            try:
                async with gate, asyncio.timeout(timeout):
                    results[name] = await start()
                errors.pop(name, None)
                return
            except Exception as error:
                errors[name] = error
                if attempt + 1 < attempts:
                    await asyncio.sleep(random.uniform(0, SCALE * 2 ** attempt))

    async with asyncio.TaskGroup() as group:
        for name, start in steps.items():
            group.create_task(one(name, start))
    return results, errors


async def helper():
    """Five steps: one fails once and recovers, one always hangs."""
    print("\nrun_steps with a flaky step and a step that hangs")
    tries = {"flaky": 0}

    async def flaky():
        tries["flaky"] += 1
        await asyncio.sleep(SCALE)
        if tries["flaky"] == 1:
            raise RuntimeError("503")
        return "ok"

    async def fine():
        await asyncio.sleep(2 * SCALE)
        return "ok"

    steps = {"a": fine, "b": fine, "c": fine, "flaky": flaky, "hangs": lambda: asyncio.sleep(3600)}
    results, errors = await run_steps(steps, gate=asyncio.Semaphore(5), timeout=6 * SCALE)
    print(f"  results: {sorted(results)}")
    print(f"  errors:  {({name: type(error).__name__ for name, error in errors.items()})}")


async def main():
    rng = random.Random(1)
    fan_out(rng)
    first_k(rng)
    await failures()
    await rate_limit()
    await helper()


if __name__ == "__main__":
    asyncio.run(main())

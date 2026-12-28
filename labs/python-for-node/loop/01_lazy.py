"""Calling a coroutine function does not start it."""
import asyncio
import time


async def fetch(name: str) -> str:
    """Pretend to wait for the network."""
    print(f"  start {name} at {time.perf_counter() - T0:.1f}s")
    await asyncio.sleep(0.5)
    return name


async def main():
    """Compare bare coroutines with tasks."""
    global T0
    T0 = time.perf_counter()
    a, b = fetch("a"), fetch("b")
    await a, await b
    print(f"coroutines: {time.perf_counter() - T0:.1f}s")
    T0 = time.perf_counter()
    a, b = asyncio.create_task(fetch("a")), asyncio.create_task(fetch("b"))
    await a, await b
    print(f"tasks: {time.perf_counter() - T0:.1f}s")


asyncio.run(main())

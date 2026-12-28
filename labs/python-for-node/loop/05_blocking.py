"""How long the event loop is stuck during one second of different work."""
import asyncio
import sys
import time
from concurrent.futures import InterpreterPoolExecutor, ProcessPoolExecutor


def spin(seconds: float = 1.0) -> int:
    """Use the CPU for the given time, in Python code."""
    end, count = time.perf_counter() + seconds, 0
    while time.perf_counter() < end:
        count += 1
    return count


async def worst_delay(work) -> float:
    """Run the work next to a 5 ms timer and return its worst delay in ms."""
    delays, stop = [0.0], False

    async def ticker():
        while not stop:
            start = time.perf_counter()
            await asyncio.sleep(0.005)
            delays.append(time.perf_counter() - start - 0.005)

    task = asyncio.create_task(ticker())
    await asyncio.sleep(0.05)
    await work()
    stop = True
    await task
    return max(delays) * 1000


async def main():
    """Compare five ways to run one second of work."""
    loop = asyncio.get_running_loop()

    async def direct_sleep():
        time.sleep(1)

    async def direct_cpu():
        spin()

    with ProcessPoolExecutor(1) as processes, InterpreterPoolExecutor(1) as interpreters:
        await loop.run_in_executor(processes, spin, 0.01)
        await loop.run_in_executor(interpreters, spin, 0.01)
        cases = {
            "asyncio.sleep(1)": lambda: asyncio.sleep(1),
            "time.sleep(1)": direct_sleep,
            "to_thread(time.sleep, 1)": lambda: asyncio.to_thread(time.sleep, 1),
            "CPU in the coroutine": direct_cpu,
            "to_thread(CPU)": lambda: asyncio.to_thread(spin),
            "process pool (CPU)": lambda: loop.run_in_executor(processes, spin),
            "interpreter pool (CPU)": lambda: loop.run_in_executor(interpreters, spin),
        }
        for name, work in cases.items():
            results = [await worst_delay(work) for _ in range(3)]
            print(f"{name:28} worst timer delay {min(results):7.1f} to {max(results):7.1f} ms")


if __name__ == "__main__":
    print(sys.version.split()[0], "GIL" if getattr(sys, "_is_gil_enabled", lambda: True)() else "no GIL")
    asyncio.run(main())

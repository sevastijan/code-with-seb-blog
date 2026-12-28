"""A timeout cancels the work, and broad exception handlers can break that."""
import asyncio
import time


async def well_behaved():
    """Clean up when cancelled."""
    try:
        await asyncio.sleep(1)
        print("  work finished anyway")
    finally:
        print("  connection closed")


async def retrying(handler):
    """Retry three times and swallow whatever the handler type covers."""
    for attempt in range(3):
        try:
            await asyncio.sleep(0.5)
        except handler as error:
            print(f"  attempt {attempt}: swallowed {type(error).__name__}")


async def run(label, work):
    """Give the work 0.2 seconds and report the outcome."""
    print(label)
    start = time.perf_counter()
    try:
        async with asyncio.timeout(0.2):
            await work
        print("  no timeout reported")
    except TimeoutError:
        print("  TimeoutError")
    print(f"  after {time.perf_counter() - start:.1f}s")


async def main():
    """Compare handlers."""
    await run("finally", well_behaved())
    await run("except Exception", retrying(Exception))
    await run("except BaseException", retrying(BaseException))
    await asyncio.sleep(1)


asyncio.run(main())

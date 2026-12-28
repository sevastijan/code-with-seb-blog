"""An error in a background task does not stop the program."""
import asyncio


async def broken():
    """Fail at once."""
    raise RuntimeError("background job failed")


async def main():
    """Start the failing task and keep it, as a server would."""
    task = asyncio.create_task(broken())
    await asyncio.sleep(0.2)
    print("still running, nothing logged so far")
    del task
    await asyncio.sleep(0)
    print("task released")


asyncio.run(main())

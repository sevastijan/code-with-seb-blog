"""A task that nobody references can be garbage collected before it ends."""
import asyncio
import gc

lost = 0


async def audit():
    """Wait for a reply on a future that only this task knows about."""
    await asyncio.get_running_loop().create_future()


async def main():
    """Start 100 tasks, with and without keeping them, and run the collector."""
    def count_lost(loop, context):
        global lost
        lost += "destroyed but it is pending" in context["message"]

    asyncio.get_running_loop().set_exception_handler(count_lost)
    kept = {asyncio.create_task(audit()) for _ in range(100)}
    await asyncio.sleep(0)
    gc.collect()
    print(f"kept in a set: {lost} of 100 lost")
    for _ in range(100):
        asyncio.create_task(audit())
    await asyncio.sleep(0)
    gc.collect()
    print(f"not kept: {lost} of 100 lost")
    for _ in range(100):
        asyncio.create_task(asyncio.sleep(0.1))
    before = lost
    await asyncio.sleep(0)
    gc.collect()
    print(f"not kept, but waiting for a timer: {lost - before} of 100 lost")
    for task in kept:
        task.cancel()


asyncio.run(main())

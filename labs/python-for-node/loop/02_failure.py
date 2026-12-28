"""What happens to the other jobs when one fails."""
import asyncio


async def job(name: str, delay: float, fail: bool = False):
    """Wait, then fail or finish; report a cancellation."""
    try:
        await asyncio.sleep(delay)
        if fail:
            raise ValueError(f"{name} failed")
        print(f"  {name} finished")
    except asyncio.CancelledError:
        print(f"  {name} cancelled")
        raise


async def main():
    """Run the same three jobs in gather and in a TaskGroup."""
    print("gather")
    try:
        await asyncio.gather(job("charge", 0.1, True), job("email", 0.2), job("ship", 0.3))
    except ValueError as error:
        print(f"  caught {error}")
    await asyncio.sleep(0.4)
    print("TaskGroup")
    try:
        async with asyncio.TaskGroup() as group:
            group.create_task(job("charge", 0.1, True))
            group.create_task(job("email", 0.2))
            group.create_task(job("ship", 0.3))
    except* ValueError as errors:
        print(f"  caught {errors.exceptions}")
    await asyncio.sleep(0.4)


asyncio.run(main())

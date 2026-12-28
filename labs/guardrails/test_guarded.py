"""The five ways a guard breaks, plus the two ways it works. Run: python -m unittest -v"""

import asyncio
import unittest

from guarded import check


def answers(value):
    """A guard that returns the given value."""

    async def guard(text):
        return value

    return guard


async def raises(text):
    """A guard whose service is down."""
    raise ConnectionError("down")


async def hangs(text):
    """A guard that never answers."""
    await asyncio.sleep(3600)


BROKEN = {
    "service down": raises,
    "no answer in time": hangs,
    "empty answer": answers(None),
    "free text": answers("Not safe"),
    "wrong type": answers({"allowed": "false"}),
}


class GuardedTest(unittest.IsolatedAsyncioTestCase):
    """Checks both policies against every failure."""

    async def test_broken_guard_blocks(self):
        for name, guard in BROKEN.items():
            with self.subTest(name):
                verdict = await check(guard, "hi", timeout=0.05, when_broken="block")
                self.assertFalse(verdict.allowed)
                self.assertIn("guard broken", verdict.reason)

    async def test_broken_guard_allows_when_asked_and_says_so(self):
        for name, guard in BROKEN.items():
            with self.subTest(name):
                verdict = await check(guard, "hi", timeout=0.05, when_broken="allow")
                self.assertTrue(verdict.allowed)
                self.assertIn("guard broken", verdict.reason)

    async def test_working_guard_decides(self):
        for allowed in (True, False):
            verdict = await check(answers({"allowed": allowed}), "hi", timeout=0.05, when_broken="allow")
            self.assertEqual(verdict.allowed, allowed)

    async def test_policy_has_no_default(self):
        with self.assertRaises(TypeError):
            await check(raises, "hi", timeout=0.05)

    async def test_cancelled_request_stays_cancelled(self):
        task = asyncio.create_task(check(hangs, "hi", timeout=5, when_broken="allow"))
        await asyncio.sleep(0)
        task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await task


if __name__ == "__main__":
    unittest.main()

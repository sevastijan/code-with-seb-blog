"""Runs a guard so that every broken outcome becomes a clear decision."""

import asyncio
from dataclasses import dataclass


@dataclass(frozen=True)
class Verdict:
    """The decision for one message and the reason, for the log."""

    allowed: bool
    reason: str


def read_verdict(raw):
    """Accepts exactly {"allowed": true} or {"allowed": false}. Anything else is an error."""
    if not isinstance(raw, dict) or set(raw) != {"allowed"} or not isinstance(raw["allowed"], bool):
        raise ValueError("unreadable verdict")
    return raw["allowed"]


async def check(guard, text, *, timeout, when_broken):
    """Asks the guard and returns a Verdict, also when the guard breaks.

    `when_broken` has no default on purpose: "block" or "allow" has to be
    written at every call, so that the choice shows up in code review.
    """
    if when_broken not in ("block", "allow"):
        raise ValueError("when_broken must be 'block' or 'allow'")
    try:
        async with asyncio.timeout(timeout):
            allowed = read_verdict(await guard(text))
    except Exception as error:
        return Verdict(when_broken == "allow", f"guard broken: {type(error).__name__}")
    return Verdict(allowed, "guard allowed" if allowed else "guard blocked")

"""The task that every framework gets: one instruction, two tools, one question."""
import functools
import logging
import time

INSTRUCTIONS = "You are the support agent of a shop. Answer in one sentence."
QUESTION = "Where is my order 70112?"
CALLS = []
MAX_ROUNDS = 8
TOOL_FAILED = "The tool failed for a technical reason. Do not try again. Tell the customer that you cannot see the order right now."


class IncompleteAnswer(Exception):
    """The run ended, but not with a normal answer of the model."""


def safe(tool):
    """The log gets the real error, the model a neutral sentence. Works in every framework."""
    @functools.wraps(tool)
    def wrapper(*arguments, **named):
        try:
            return tool(*arguments, **named)
        except Exception:
            logging.exception("tool %s failed", tool.__name__)
            return TOOL_FAILED
    return wrapper


def checked(text, reason):
    """Returns the text only when the model ended it by itself."""
    if str(getattr(reason, "value", reason)) != "stop" or not text:
        raise IncompleteAnswer(f"finish reason {getattr(reason, 'value', reason)}, text {text!r}")
    return text


def get_order(order_id: int) -> str:
    """Returns the status and the parcel number of one order."""
    CALLS.append(order_id)
    if order_id < 10:
        time.sleep(0.5)
    if order_id == 13:
        raise RuntimeError("connection to db-internal-7 refused, user=shop_admin")
    return f"Order {order_id}: sent, parcel PL{order_id}"


def get_parcel(parcel_id: str) -> str:
    """Returns the last known place of a parcel."""
    return f"Parcel {parcel_id}: sorting centre"

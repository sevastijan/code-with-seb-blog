"""An output guard on a streamed answer: what the user has seen before the block.

The guard looks for a card number. Three versions run on the same stream:
each chunk alone, the whole text so far, and a buffer that holds back the tail
which could still turn into a card number.
"""

import re

CARD = re.compile(r"\b(?:\d[ -]?){15}\d\b")
TAIL = re.compile(r"(?:\d[ -]?){1,18}$")
ANSWER = "The order is paid. The card on file is 4242 4242 4242 4242, and the refund takes five days."


def chunks(size):
    """Cuts the answer the way a model streams it."""
    return [ANSWER[i : i + size] for i in range(0, len(ANSWER), size)]


def each_chunk(parts):
    """Checks every chunk on its own."""
    shown = ""
    for part in parts:
        if CARD.search(part):
            return shown, "blocked"
        shown += part
    return shown, "finished"


def text_so_far(parts):
    """Checks everything received so far, then shows the new chunk."""
    shown = ""
    for part in parts:
        if CARD.search(shown + part):
            return shown, "blocked"
        shown += part
    return shown, "finished"


def hold_tail(parts):
    """Shows only text that can no longer become part of a card number."""
    shown, held = "", ""
    for part in parts:
        held += part
        if CARD.search(held):
            return shown, "blocked"
        tail = TAIL.search(held)
        cut = tail.start() if tail else len(held)
        shown, held = shown + held[:cut], held[cut:]
    return shown + held, "finished"


def digits_shown(text):
    """How many digits of the card number the user has seen."""
    return sum(char.isdigit() for char in text)


for size in (4, 12, 40):
    for guard in (each_chunk, text_so_far, hold_tail):
        shown, end = guard(chunks(size))
        print(f"chunks of {size:2}  {guard.__name__:12} {end:9} {digits_shown(shown):2} of 16 digits shown")

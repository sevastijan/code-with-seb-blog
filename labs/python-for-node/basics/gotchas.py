"""Python behaviour that surprises people who come from JavaScript."""


def add(item, items=[]):
    """Collect items; the default list is created once, when the function is defined."""
    items.append(item)
    return items


def price(amount: int) -> int:
    """Double a price; the annotations are not checked at run time."""
    return amount * 2


def attempt(label, action):
    """Print the result of an action, or the exception it raised."""
    try:
        print(f"{label:32} {action()!r}")
    except Exception as error:
        print(f"{label:32} {type(error).__name__}: {error}")


add("a")
attempt("shared default argument", lambda: add("b"))
attempt("bool([]), bool({})", lambda: (bool([]), bool({})))
attempt("'5' * 2 with int annotation", lambda: price("5"))
attempt("'5' + 2", lambda: "5" + 2)
attempt("missing key", lambda: {"id": 1}["name"])
attempt("missing key with get", lambda: {"id": 1}.get("name"))
attempt("-7 // 2, -7 % 3", lambda: (-7 // 2, -7 % 3))
attempt("round(2.5), round(3.5)", lambda: (round(2.5), round(3.5)))
attempt("2**53 + 1", lambda: 2**53 + 1)
attempt("[1, 2] == [1, 2]", lambda: [1, 2] == [1, 2])
attempt("True == 1, True + True", lambda: (True == 1, True + True))
attempt("sorted([10, 9, 1])", lambda: sorted([10, 9, 1]))
attempt("closures in a loop", lambda: [f() for f in [lambda: i for i in range(3)]])
attempt("len of an emoji family", lambda: len("\N{MAN}\u200d\N{WOMAN}"))
attempt("0 or 'default'", lambda: 0 or "default")
attempt("items[-1]", lambda: [1, 2, 3][-1])

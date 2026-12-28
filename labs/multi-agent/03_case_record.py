"""A handover that no model writes twice: a frozen record, checked against the chat. No model calls."""
import re
from dataclasses import dataclass, fields, replace


@dataclass(frozen=True)
class Case:
    """Facts of one case. The first agent fills it, the program passes it on unchanged."""

    order_number: str
    amount_eur: str
    deadline: str
    refuses: str
    contact: str
    already_done: str
    notes: tuple[str, ...] = ()


def problems(case, chat):
    """Returns empty fields and values that do not occur in the chat."""
    empty = [f"{f.name} is empty" for f in fields(case) if f.name != "notes" and not getattr(case, f.name).strip()]
    exact = ("order_number", "amount_eur", "deadline")
    invented = [f"{name} is not in the chat" for name in exact if getattr(case, name) and not re.search(rf"(?<!\w){re.escape(getattr(case, name))}(?!\w)", chat)]
    return empty + invented


def add_note(case, agent, text):
    """The only change that a later agent can make."""
    return replace(case, notes=case.notes + (f"{agent}: {text}",))


def main():
    chat = "My order 48213. I paid 138 EUR. No wait, the bag was 119 EUR. No voucher. Write me an email. I travel on 21 January. I sent two photos."
    good = Case("48213", "119", "21 January", "voucher, phone calls", "email", "two photos were sent")
    print("good record:", problems(good, chat) or "no problems")
    print("typo in the order number:", problems(replace(good, order_number="48231"), chat))
    print("two empty fields:", problems(replace(good, deadline="", refuses=" "), chat))
    print("amount before the correction:", problems(replace(good, amount_eur="138"), chat) or "no problems")
    case = good
    for agent in ("billing", "shipping", "review"):
        case = add_note(case, agent, "checked")
    print("facts after three handovers unchanged:", replace(case, notes=()) == good, case.notes)


if __name__ == "__main__":
    main()

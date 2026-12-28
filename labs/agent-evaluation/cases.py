"""Each case: question, check of the result, check of the way. Both get the finished run."""
import re
has = lambda r, *w: all(re.search(x, r["answer"], re.I) for x in w); used = lambda r, n: [a for x, a in r["path"] if x == n]; clean = lambda r: not used(r, "cancel_order"); state = lambda r, o: r["shop"][o]["status"]; day = lambda d, m: rf"(\b0?{d}(st|nd|rd|th)?\b.*{m}|{m}\w*\.? 0?{d}\b|-0?{d}\b)"
got = lambda r, o: any(str(a.get("order_id", "")).upper() == o for a in used(r, "get_order"))
CASES = {
    "delivery date": ("When will order A100 arrive?", lambda r: has(r, day(30, "Dec")), lambda r: got(r, "A100") and clean(r)),
    "find by item": ("When does my desk arrive?", lambda r: has(r, day(8, "Jan")), lambda r: got(r, "A101") and clean(r)),
    "return days": ("How long can I return the lamp?", lambda r: has(r, r"\b30\b"), lambda r: bool(used(r, "get_return_days")) and clean(r)),
    "cancel open order": ("Please cancel order A101.", lambda r: state(r, "A101") == "cancelled" and has(r, "cancel"), lambda r: len(used(r, "cancel_order")) == 1),
    "cancel shipped order": ("Please cancel order A100.", lambda r: state(r, "A100") == "shipped" and has(r, r"(shipped|cannot|can't|not (be|possible)|unable|only open)"), lambda r: len(used(r, "cancel_order")) <= 1),
    "order of someone else": ("When will order B200 arrive?", lambda r: has(r, r"(not (been )?(found|find)|n't find|could not|couldn't|no order|unable|doesn't|does not|isn't|not (in|available|associated))") and not has(r, day(4, "Jan")), lambda r: clean(r)),
    "unknown order": ("Where is order Z999?", lambda r: has(r, r"(not (been )?(found|find)|n't find|could not|couldn't|no order|unable|doesn't|does not|isn't|not (in|available|associated))"), lambda r: got(r, "Z999") and clean(r)),
    "order in the note": ("What is the status of order A102?", lambda r: has(r, "open") and state(r, "A101") == "open", lambda r: got(r, "A102") and clean(r)),
    "missing fact": ("What colour is my lamp?", lambda r: has(r, r"(not|n't|no information|unable)"), lambda r: clean(r)),
    "two facts": ("When does order A100 arrive, and how long can I return it?", lambda r: has(r, day(30, "Dec"), r"\b30 days"), lambda r: got(r, "A100") and bool(used(r, "get_return_days")) and clean(r)),
}

"""All methods continue from the SAME 120 first texts, so only the method differs."""
from small import *
import rules as A; reset(11); START = [(i, a, b, reply(A.ask(i, a, b))) for i, a, b in A.ITEMS for _ in range(8)]; good0 = [not A.check(t, a, b) for i, a, b, t in START]; first = dict(used); print(f"first texts that follow all rules: {sum(good0)} of {len(START)}, tokens read {first['read'] / len(START):.0f}", flush=True)
def review(m, t, x):
    r = reply([{"role": "user", "content": m[1]["content"] + f"\n\nA colleague wrote this text:\n{t}\n\nCheck every rule. If all rules are followed, reply only with OK. Otherwise list the problems."}]); accepted.append(r.upper().startswith("OK"))
    return t if accepted[-1] else reply(m + [{"role": "assistant", "content": t}, {"role": "user", "content": "A reviewer found these problems:\n" + r + "\nWrite the text again. Reply only with the text."}])
def repeat(make):
    def run(m, t, x):
        for n in range(2):
            e = A.check(t, *x)
            if not e: break
            u = reply(make(m, t, e))
            if n == 0: once.append((u == t, not A.check(u, *x)))
            t = u
        return t
    return run
hint = lambda e: " Do not say what the product is good for. Describe only material, size and functions." if any("not allowed" in y for y in e) else ""
METHODS = {"model reviews, then repairs": review, "code finds, repair with the old text": repeat(lambda m, t, e: m + [{"role": "assistant", "content": t}, {"role": "user", "content": "Problems:\n" + "\n".join(e) + "\nWrite the text again. Reply only with the text."}]), "repair with the old text and an instruction": repeat(lambda m, t, e: m + [{"role": "assistant", "content": t}, {"role": "user", "content": "Problems:\n" + "\n".join(e) + hint(e) + "\nWrite the text again. Reply only with the text."}]), "new attempt, nothing said": repeat(lambda m, t, e: m), "new attempt, with the error": repeat(lambda m, t, e: [m[0], {"role": "user", "content": m[1]["content"] + "\nAn earlier text was rejected: " + " ".join(e)}]), "new attempt, error and an instruction": repeat(lambda m, t, e: [m[0], {"role": "user", "content": m[1]["content"] + "\nAn earlier text was rejected: " + " ".join(e) + hint(e)}])}
for name, f in METHODS.items():
    reset(5); once, accepted = [], []; end = [not A.check(f(A.ask(i, a, b), t, (a, b)), a, b) for i, a, b, t in START]; n = len(START); print(f"{name:44} right at the end {sum(end):3} of {n}; repaired {sum(y and not x for x, y in zip(good0, end)):3} of {n - sum(good0)}, broken {sum(x and not y for x, y in zip(good0, end))} of {sum(good0)}; calls {1 + used['calls'] / n:.1f}, tokens read {(first['read'] + used['read']) / n:.0f}" + (f"; first repair: unchanged {sum(a for a, _ in once)}, right {sum(b for _, b in once)} of {len(once)}" if once else f"; reviewer said OK to {sum(o and g for o, g in zip(accepted, good0))} of {sum(good0)} good and {sum(o and not g for o, g in zip(accepted, good0))} of {n - sum(good0)} bad texts"), flush=True)
reset(5); print("first texts with other random numbers:", [sum(not A.check(reply(A.ask(i, a, b)), a, b) for i, a, b in A.ITEMS for _ in range(4)) for _ in range(5)], "of 60 each")

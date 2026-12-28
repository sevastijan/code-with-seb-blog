"""Tokens of one agent against a supervisor with specialists, for the same work. A calculation, no model calls.

Every model call sends the whole history again. One agent has one long history, specialists have several
short ones, but each of them needs instructions, a handover and the shared context.
Usage: python 02_split_cost.py [result tokens per step]
"""
import sys

CALL, FINAL = 60, 200              # tokens that a model writes: a tool call, a final answer
HANDOVER, REPORT = 150, 200        # tokens for the task of a specialist and for its result
SUPERVISOR = 600                   # instructions and descriptions of the specialists
AGENT_BASE, PER_TOOL, TOOLS = 400, 120, 12
CACHE_WRITE, CACHE_READ, OUTPUT = 1.25, 0.10, 5


def run(base, rounds, seen=0):
    """One loop. `rounds` lists (written, added result) per call, `seen` is what the cache already has.

    Returns (read, written, cost, cost with cache)."""
    history, read, written, cost, cached = base, 0, 0, 0.0, 0.0
    for out, result in rounds:
        read, written = read + history, written + out
        cost += history + out * OUTPUT
        cached += seen * CACHE_READ + (history - seen) * CACHE_WRITE + out * OUTPUT
        seen, history = history, history + out + result
    return read, written, cost, cached


def add(*parts):
    return tuple(sum(values) for values in zip(*parts))


def single(steps, result, shared):
    return run(AGENT_BASE + PER_TOOL * TOOLS + shared, [(CALL, result)] * steps + [(FINAL, 0)])


def split(steps, result, shared, agents):
    """The supervisor calls one specialist after the other. Every specialist gets the shared context."""
    boss = run(SUPERVISOR, [(HANDOVER, REPORT)] * agents + [(FINAL, 0)])
    base = AGENT_BASE + PER_TOOL * TOOLS // agents + HANDOVER + shared
    return add(boss, *[run(base, [(CALL, result)] * (steps // agents) + [(REPORT, 0)]) for _ in range(agents)])


def phases(steps, result, shared, parts):
    """One agent with all tools. After every part it writes a report and drops the tool results of that part."""
    base = AGENT_BASE + PER_TOOL * TOOLS + shared
    runs = [run(base + REPORT * i, [(CALL, result)] * (steps // parts) + [(REPORT, 0)], seen=base if i else 0) for i in range(parts)]
    return add(*runs)


def main():
    result = int(sys.argv[1]) if len(sys.argv) > 1 else 800
    print(f"{result} tokens per tool result, cost in thousands of input tokens. 'phases' = one agent that drops old results twice")
    for shared in (0, 3_000, 10_000):
        for label, index in (("without cache", 2), ("with cache", 3)):
            print(f"\nshared context {shared}, {label}\n{'steps':>6}{'one':>9}{'3 agents':>10}{'phases':>9}{'3 agents / one':>16}{'phases / one':>14}")
            for steps in (3, 6, 9, 12, 18, 24, 36, 60):
                one, three, short = (f(*args)[index] / 1000 for f, args in ((single, (steps, result, shared)), (split, (steps, result, shared, 3)), (phases, (steps, result, shared, 3))))
                print(f"{steps:>6}{one:>9.1f}{three:>10.1f}{short:>9.1f}{three / one:>16.2f}{short / one:>14.2f}")
    print("\nnumber of specialists for 12 and 36 steps, no shared context: cost / one agent, without and with cache")
    for agents in (2, 3, 4, 6, 12):
        ratios = [split(steps, result, 0, agents)[i] / single(steps, result, 0)[i] for steps in (12, 36) for i in (2, 3)]
        print(f"{agents:>6}" + "".join(f"{ratio:>8.2f}" for ratio in ratios))


if __name__ == "__main__":
    main()

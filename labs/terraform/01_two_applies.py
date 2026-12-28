"""Two people apply the same change at the same time, with and without a lock."""
from collections import Counter

from common import ids, reset_s3, start, state, tf, workdir

RUNS = 12


def race(lock, *apply_args):
    """Returns (servers that exist, servers in state, exit codes) after two parallel applies."""
    reset_s3()
    cloud = workdir()
    people = [workdir("servers") for _ in range(2)]
    for person in people:
        tf(person, "init", f"-backend-config=use_lockfile={lock}")
    args = ["apply", "-auto-approve", "-input=false", f"-var=cloud={cloud}", "-var=server_count=3", *apply_args]
    processes = [start(person, *args) for person in people]
    outputs = [p.communicate()[0] for p in processes]
    codes = sorted(p.returncode for p in processes)
    recorded = ids(state(people[0]))
    existing = {f.name for f in cloud.iterdir()}
    return (len(existing), len(existing & recorded), tuple(codes)), outputs


for name, lock, extra in [
    ("no lock", "false", []),
    ("use_lockfile", "true", []),
    ("use_lockfile + -lock-timeout=60s", "true", ["-lock-timeout=60s"]),
]:
    results = Counter()
    for _ in range(RUNS):
        result, outputs = race(lock, *extra)
        results[result] += 1
    print(f"\n== {name}")
    for (existing, recorded, codes), times in results.items():
        print(f"{times}/{RUNS}: servers={existing} in_state={recorded} exit_codes={codes}")
    if name == "use_lockfile":
        print(next(o for o in outputs if "Error" in o))
    if name == "no lock":
        print("\n--\n".join(o[-700:] for o in outputs))

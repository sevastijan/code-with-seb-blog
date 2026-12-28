"""Stops an apply half way in three ways and compares the cloud with the state."""
import os
import re
import signal
import time
from concurrent.futures import ThreadPoolExecutor

from common import ids, plan_actions, reset_s3, start, state, tf, workdir

RUNS = 6


def attempt(run, stop, servers, seconds, after):
    """Starts an apply, stops it after N existing servers, returns what is left."""
    cloud, cwd = workdir(), workdir("servers")
    tf(cwd, "init", "-backend-config=use_lockfile=true", f"-backend-config=key={stop}-{servers}-{run}")
    variables = [f"-var=cloud={cloud}", f"-var=server_count={servers}", f"-var=seconds={seconds}"]
    process = start(cwd, "apply", "-auto-approve", "-input=false", "-parallelism=1", *variables)
    while len(list(cloud.iterdir())) < after:
        time.sleep(0.05)
    if stop == "SIGKILL":
        os.killpg(process.pid, signal.SIGKILL)
    else:
        process.send_signal(signal.SIGINT)
    output = process.communicate()[0]
    existing = {f.name for f in cloud.iterdir()}
    recorded = ids(state(cwd))
    blocked = tf(cwd, "plan", "-input=false", *variables, check=False)
    lock = re.search(r"Lock Info:\s+ID:\s+(\S+)", blocked.stderr)
    if lock:
        tf(cwd, "force-unlock", "-force", lock.group(1))
    planned = plan_actions(cwd, *variables)
    creates = sum(a in ("create", "delete/create") for a in planned.values())
    return dict(exist=len(existing), in_state=len(existing & recorded), locked=bool(lock),
                next_plan_creates=creates), output


reset_s3()
cases = [("SIGKILL", 10, 1, 5), ("SIGINT", 10, 1, 5), ("SIGKILL", 40, 1, 30)]
with ThreadPoolExecutor(9) as pool:
    futures = [(c, pool.submit(attempt, run, *c)) for c in cases for run in range(RUNS)]
    for case, future in futures:
        result, output = future.result()
        print(case, result)
print(output[-400:])

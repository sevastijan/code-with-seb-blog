"""Kills the process inside a run, resumes in a new process, counts side effects."""
import collections, os, subprocess, sys, tempfile, time, uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Annotated
import operator
from typing_extensions import TypedDict
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.graph import END, START, StateGraph

DB = os.environ["LAB_DB"]


class State(TypedDict, total=False):
    order: str
    log: Annotated[list, operator.add]


def effect(name):
    """Stands for a payment or an email: something outside the graph."""
    with open(os.environ["LAB_LOG"], "a") as f: f.write(name + "\n")


def worker(where, mode, thread):
    def node(name):
        def run(state):
            if where.startswith(f"start:{name}"):
                time.sleep(float(where.split("+")[1]) / 1000); os._exit(9)
            effect(name)
            if where == f"after:{name}": os._exit(9)
            return {"log": [name]}
        return run
    b = StateGraph(State)
    names = ["reserve", "charge", "email"]
    for n in names: b.add_node(n, node(n))
    for a, c in zip([START, *names], [*names, END]): b.add_edge(a, c)
    with PostgresSaver.from_conn_string(DB) as cp:
        g = b.compile(checkpointer=cp)
        cfg = {"configurable": {"thread_id": thread}}
        resume = where == "none"
        try: g.invoke(None if resume else {"order": "o1", "log": []}, cfg, durability=mode)
        except Exception as e: print(type(e).__name__)


if len(sys.argv) > 1:
    worker(*sys.argv[1:]); sys.exit()

with PostgresSaver.from_conn_string(DB) as cp: cp.setup()
for where in ("start:email+0", "start:email+5", "start:email+50", "after:charge"):
    for mode in ("sync", "async", "exit"):
        def once(_):
            log = tempfile.mktemp(); open(log, "w").close(); th = str(uuid.uuid4())
            env = {**os.environ, "LAB_LOG": log}
            subprocess.run([sys.executable, __file__, where, mode, th], env=env, capture_output=True)
            out = subprocess.run([sys.executable, __file__, "none", mode, th], env=env, capture_output=True, text=True).stdout.strip()
            c = collections.Counter(open(log).read().split())
            return f"charge x{c['charge']}, email x{c['email']}" + (f", resume: {out}" if out else "")
        with ThreadPoolExecutor(4) as pool: seen = collections.Counter(pool.map(once, range(12)))
        print(f"crash {where:14} durability={mode:6} {dict(seen)}", flush=True)

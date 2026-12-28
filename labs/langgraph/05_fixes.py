"""The fixes from the articles: guarded resume, node alias, thread lock, node tests."""
import operator, os, threading, time
from contextlib import contextmanager
from typing import Annotated
import psycopg
from typing_extensions import TypedDict
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt

DB = os.environ["LAB_DB"]
class State(TypedDict, total=False):
    draft: str; approved: str; sent: bool

def write(state): return {"draft": "hello"}
def approve(state): return {"approved": interrupt("Send?")}
def send(state): return {"sent": state["approved"] == "yes"}
def route(state): return "send" if state["approved"] == "yes" else END

def build(checkpointer=None, name="approve", alias=False):
    b = StateGraph(State)
    b.add_node("write", write); b.add_node(name, approve); b.add_node("send", send)
    b.add_edge(START, "write"); b.add_edge("write", name); b.add_conditional_edges(name, route, ["send", END])
    if alias:
        b.add_node("approve", approve); b.add_conditional_edges("approve", route, ["send", END])
    b.add_edge("send", END)
    return b.compile(checkpointer=checkpointer)

def resume(graph, config, answer):
    """Refuses to resume a thread the current graph sees as finished."""
    if not graph.get_state(config).next:
        raise RuntimeError(f"nothing to resume in thread {config['configurable']['thread_id']}")
    return graph.invoke(Command(resume=answer), config)

cfg = {"configurable": {"thread_id": "t"}}
cp = InMemorySaver(); build(cp).invoke({}, cfg)
try: resume(build(cp, "review"), cfg, "yes")
except RuntimeError as e: print("guard:", e)
print("alias:", resume(build(cp, "review", alias=True), cfg, "yes"))

# node and routing tests without a model or a checkpointer
g = build()
assert g.nodes["write"].invoke({}) == {"draft": "hello"}
assert route({"approved": "no"}) == END
# start in the middle
cp = InMemorySaver(); g = build(cp)
g.update_state(cfg, {"draft": "hi", "approved": "yes"}, as_node="approve")
assert g.invoke(None, cfg)["sent"] is True
print("node tests: ok")

@contextmanager
def thread_lock(thread_id):
    """One run at a time per thread, across processes."""
    with psycopg.connect(DB, autocommit=True) as conn:
        conn.execute("SELECT pg_advisory_lock(hashtextextended(%s, 0))", (thread_id,))
        yield

class Chat(TypedDict, total=False): log: Annotated[list, operator.add]
def reply(state): time.sleep(.2); return {"log": [f"answer to {state['log'][-1]}"]}
b = StateGraph(Chat); b.add_node("reply", reply); b.add_edge(START, "reply"); b.add_edge("reply", END)
def race(thread_id, locked):
    config = {"configurable": {"thread_id": thread_id}}
    def run(text):
        with PostgresSaver.from_conn_string(DB) as saver:
            graph = b.compile(checkpointer=saver)
            if not locked: return graph.invoke({"log": [text]}, config)
            with thread_lock(thread_id): return graph.invoke({"log": [text]}, config)
    ts = [threading.Thread(target=run, args=(q,)) for q in ("q1", "q2")]
    for t in ts: t.start(); time.sleep(.08)
    for t in ts: t.join()
    with PostgresSaver.from_conn_string(DB) as saver: return b.compile(checkpointer=saver).get_state(config).values["log"]
with PostgresSaver.from_conn_string(DB) as saver: saver.setup()
print("two runs, no lock:", [race(f"a{i}", False) for i in range(3)])
print("two runs, lock   :", [race(f"b{i}", True) for i in range(3)])

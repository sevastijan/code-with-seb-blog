"""Three ways to stop at a node, then resume after that node was renamed. Uses Postgres."""
import logging, os
from typing_extensions import TypedDict
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt

logging.basicConfig(level=logging.WARNING)


class State(TypedDict, total=False):
    ok: str
    sent: bool


def build(name, node, saver, **options):
    b = StateGraph(State)
    b.add_node("write", lambda s: {}); b.add_node(name, node); b.add_node("send", lambda s: {"sent": True})
    b.add_edge(START, "write"); b.add_edge("write", name); b.add_edge(name, "send"); b.add_edge("send", END)
    return b.compile(checkpointer=saver, **options)


def ask(state): return {"ok": interrupt("Send?")}
def fail(state): raise ValueError("boom")
def work(state): return {"ok": "yes"}


with PostgresSaver.from_conn_string(os.environ["LAB_DB"]) as saver:
    saver.setup()

    cfg = {"configurable": {"thread_id": "interrupt"}}
    build("approve", ask, saver).invoke({}, cfg)
    print("interrupt, renamed       :", build("review", ask, saver).invoke(Command(resume="yes"), cfg))
    print("interrupt, old name back :", build("approve", ask, saver).invoke(Command(resume="yes"), cfg))

    cfg = {"configurable": {"thread_id": "exception"}}
    try: build("approve", fail, saver).invoke({}, cfg)
    except ValueError: pass
    print("exception, renamed       :", build("review", work, saver).invoke(None, cfg))
    print("exception, old name back :", build("approve", work, saver).invoke(None, cfg))

    cfg = {"configurable": {"thread_id": "before"}}
    build("approve", work, saver, interrupt_before=["approve"]).invoke({}, cfg)
    print("interrupt_before, renamed:", build("review", work, saver).invoke(None, cfg))

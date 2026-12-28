"""Checkpoint storage and latency for one long conversation on Postgres."""
import os, statistics, sys, time
from typing import Annotated
import psycopg
from typing_extensions import TypedDict
from langchain_core.messages import AIMessage, HumanMessage
from langgraph.channels.delta import DeltaChannel
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages, _messages_delta_reducer

DB, TURNS = os.environ["LAB_DB"], int(os.environ.get("TURNS", 300))
words = "the order was shipped on monday and the customer asked about a refund for item ".split()
def text(i): return " ".join(f"{w}{(i * 31 + k) % 997}" for k, w in enumerate(words * 11))[:1000]

class Plain(TypedDict): messages: Annotated[list, add_messages]
class Delta(TypedDict): messages: Annotated[list, DeltaChannel(_messages_delta_reducer)]

def size():
    with psycopg.connect(DB, autocommit=True) as c:
        rows = c.execute("select relname, pg_total_relation_size(oid) from pg_class where relkind='r' and relnamespace='public'::regnamespace and relname not like '%migrations'").fetchall()
        n = c.execute("select count(*) from checkpoints").fetchone()[0]
    return sum(r[1] for r in rows) / 1e6, n, {r[0]: round(r[1] / 1e6, 2) for r in rows}

def reset():
    with psycopg.connect(DB, autocommit=True) as c:
        c.execute("drop schema public cascade; create schema public")

for label, schema, mode in (("add_messages", Plain, "async"), ("add_messages", Plain, "sync"), ("add_messages", Plain, "exit"),
                            ("DeltaChannel", Delta, "async")):
    reset()
    with PostgresSaver.from_conn_string(DB) as cp:
        cp.setup(); base = size()[0]
        i = [0]
        def reply(s): i[0] += 1; return {"messages": [AIMessage(text(i[0]))]}
        b = StateGraph(schema); b.add_node("reply", reply); b.add_edge(START, "reply"); b.add_edge("reply", END)
        g = b.compile(checkpointer=cp); cfg = {"configurable": {"thread_id": "t"}}; ts = []
        for k in range(TURNS):
            t = time.perf_counter(); g.invoke({"messages": [HumanMessage(text(-k))]}, cfg, durability=mode); ts.append((time.perf_counter() - t) * 1000)
        mb, n, parts = size()
        n_msgs = len(g.get_state(cfg).values["messages"])
        print(f"{label:17} {mode:5} turns={TURNS} messages={n_msgs} checkpoints={n} size={mb-base:7.2f} MB  first20 p50={statistics.median(ts[:20]):5.1f} ms  last20 p50={statistics.median(ts[-20:]):5.1f} ms", flush=True)
        if mode == "async":
            print("   ", parts)
            try:
                cp.prune(["t"], strategy="keep_latest")
                with psycopg.connect(DB, autocommit=True) as c: c.execute("vacuum full")
                mb, n, _ = size(); print(f"    after prune + vacuum full: checkpoints={n} size={mb-base:.2f} MB messages={len(g.get_state(cfg).values['messages'])}")
            except Exception as e: print("    prune:", type(e).__name__, str(e)[:160])

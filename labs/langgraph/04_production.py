"""What happens to paused threads when the graph changes, and other production cases."""
import operator, threading, time, warnings
from typing import Annotated
from typing_extensions import TypedDict
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.errors import InvalidUpdateError
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, RetryPolicy, default_retry_on, interrupt

def chain(schema, nodes, cp=None):
    b = StateGraph(schema)
    for n, f in nodes: b.add_node(n, f)
    names = [n for n, _ in nodes]
    for a, c in zip([START, *names], [*names, END]): b.add_edge(a, c)
    return b.compile(checkpointer=cp)

def attempt(label, fn):
    try: r = fn(); print(f"{label:42} -> {r!r}")
    except BaseException as e: print(f"{label:42} -> {type(e).__name__}: {str(e)[:150]}")

class S(TypedDict, total=False):
    draft: str; ok: str; sent: bool
class S2(TypedDict, total=False):
    draft: str; ok: str; sent: bool; language: str
class S3(TypedDict, total=False):
    ok: str; sent: bool

def write(s): return {"draft": "hello"}
def approve(s): return {"ok": interrupt("Send?")}
def send(s): return {"sent": s["ok"] == "yes"}
def paused():
    cp = InMemorySaver(); cfg = {"configurable": {"thread_id": "t"}}
    chain(S, [("write", write), ("approve", approve), ("send", send)], cp).invoke({}, cfg); return cp, cfg

print("--- resume a paused thread with new code")
def resume(schema, nodes):
    cp, cfg = paused(); g = chain(schema, nodes, cp)
    r = g.invoke(Command(resume="yes"), cfg); return r, "next:", g.get_state(cfg).next
attempt("same code", lambda: resume(S, [("write", write), ("approve", approve), ("send", send)]))
attempt("paused node renamed", lambda: resume(S, [("write", write), ("review", approve), ("send", send)]))
attempt("earlier node renamed", lambda: resume(S, [("compose", write), ("approve", approve), ("send", send)]))
attempt("later node renamed", lambda: resume(S, [("write", write), ("approve", approve), ("deliver", send)]))
attempt("new step added after the pause", lambda: resume(S, [("write", write), ("approve", approve), ("audit", lambda s: {}), ("send", send)]))
attempt("new field read without a default", lambda: resume(S2, [("write", write), ("approve", approve), ("send", lambda s: {"sent": s["language"] == "en"})]))
attempt("field removed from the schema", lambda: resume(S3, [("write", lambda s: {}), ("approve", approve), ("send", send)]))

print("--- node code before interrupt() on resume")
count = []
def approve2(s): count.append(1); return {"ok": interrupt("Send?")}
cp = InMemorySaver(); cfg = {"configurable": {"thread_id": "t"}}
g = chain(S, [("write", write), ("approve", approve2), ("send", send)], cp); g.invoke({}, cfg); g.invoke(Command(resume="yes"), cfg)
print("code before interrupt ran", len(count), "times")

print("--- parallel branches")
class P(TypedDict, total=False): result: str
class R(TypedDict, total=False): result: Annotated[list, operator.add]
def fan(schema, a, b_, cp=None):
    b = StateGraph(schema); b.add_node("a", a); b.add_node("b", b_); b.add_edge(START, "a"); b.add_edge(START, "b"); return b.compile(checkpointer=cp)
attempt("both write a key without a reducer", lambda: fan(P, lambda s: {"result": "a"}, lambda s: {"result": "b"}).invoke({}))
attempt("same with a reducer", lambda: fan(R, lambda s: {"result": ["a"]}, lambda s: {"result": ["b"]}).invoke({}))
runs = {"a": 0, "b": 0}
def a(s): runs["a"] += 1; return {"result": ["a"]}
def b_(s):
    runs["b"] += 1; time.sleep(.05)
    if runs["b"] == 1: raise ValueError("boom")
    return {"result": ["b"]}
cp = InMemorySaver(); g = fan(R, a, b_, cp)
attempt("one branch fails", lambda: g.invoke({}, cfg)); attempt("resume", lambda: g.invoke(None, cfg)); print("runs:", runs)

print("--- two requests on one thread")
class M(TypedDict, total=False): log: Annotated[list, operator.add]
def slow(s): time.sleep(.2); return {"log": [f"reply after {len(s['log'])}"]}
cp = InMemorySaver(); g = chain(M, [("slow", slow)], cp)
ts = [threading.Thread(target=lambda i=i: g.invoke({"log": [f"q{i}"]}, cfg)) for i in (1, 2)]
for t in ts: t.start(); time.sleep(.05)
for t in ts: t.join()
print("final state:", g.get_state(cfg).values)

print("--- default retry policy")
for e in (ConnectionError("x"), TimeoutError("x"), OSError("x"), ValueError("x"), RuntimeError("x"), KeyError("x"), Exception("x")):
    print(f"{type(e).__name__:16} retried: {default_retry_on(e)}")

print("--- the renamed node, step by step")
cp, cfg = paused()
old = [("write", write), ("approve", approve), ("send", send)]
new = [("write", write), ("review", approve), ("send", send)]
print("before          next:", chain(S, old, cp).get_state(cfg).next)
g = chain(S, new, cp); print("new code        next:", g.get_state(cfg).next, "interrupts:", g.get_state(cfg).interrupts)
print("resume returns  ", g.invoke(Command(resume="yes"), cfg))
g = chain(S, old, cp); print("old code again  next:", g.get_state(cfg).next)
attempt("resume with old code after the failure", lambda: g.invoke(Command(resume="yes"), cfg))

import httpx
for e in (httpx.ReadTimeout("x"), httpx.ConnectError("x")): print(type(e).__name__, "retried:", default_retry_on(e))

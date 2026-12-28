"""One tool-calling agent built three ways, with a scripted model instead of an API."""
import statistics, subprocess, sys, time, warnings
from typing import Any
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from langchain_core.tools import tool
from langchain.agents import create_agent
from langchain.agents.middleware import ModelCallLimitMiddleware
from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode

warnings.filterwarnings("ignore")


class Scripted(BaseChatModel):
    """Asks for the same tool `rounds` times, then answers. Counts its calls."""
    rounds: int = 3
    calls: int = 0

    @property
    def _llm_type(self) -> str:
        return "scripted"

    def bind_tools(self, tools: Any, **kwargs: Any) -> Any:
        return self

    def _generate(self, messages, stop=None, run_manager=None, **kwargs) -> ChatResult:
        self.calls += 1
        done = sum(isinstance(m, ToolMessage) for m in messages)
        msg = AIMessage("done") if done >= self.rounds else AIMessage(
            "", tool_calls=[{"name": "stock", "args": {"sku": "A1"}, "id": f"c{done}"}])
        return ChatResult(generations=[ChatGeneration(message=msg)])


@tool
def stock(sku: str) -> str:
    """Return the stock level for a product."""
    return f"{sku}: 7"


def plain(model):
    def run(text):
        messages = [HumanMessage(text)]
        while True:
            reply = model.invoke(messages)
            messages.append(reply)
            if not reply.tool_calls:
                return messages
            for call in reply.tool_calls:
                messages.append(ToolMessage(stock.invoke(call["args"]), tool_call_id=call["id"]))
    return run


def graph(model):
    b = StateGraph(MessagesState)
    b.add_node("model", lambda s: {"messages": [model.invoke(s["messages"])]})
    b.add_node("tools", ToolNode([stock]))
    b.add_edge(START, "model")
    b.add_conditional_edges("model", lambda s: "tools" if s["messages"][-1].tool_calls else END, ["tools", END])
    b.add_edge("tools", "model")
    return b.compile()


ask = {"messages": [("user", "How many A1 are left?")]}
agent = create_agent(Scripted(), [stock])
print("create_agent returns:", type(agent).__module__, type(agent).__name__)
print("create_agent nodes  :", list(agent.nodes))
print("own graph nodes     :", list(graph(Scripted()).nodes))

for rounds in (3, 20):
    m = Scripted(rounds=rounds)
    p, a, g = plain(m), create_agent(m, [stock]), graph(m)
    runs = {"plain loop": lambda: p("q"), "create_agent": lambda: a.invoke(ask), "StateGraph": lambda: g.invoke(ask)}
    for name, fn in runs.items():
        for _ in range(20): fn()
        ts = []
        for _ in range(200):
            t = time.perf_counter(); fn(); ts.append((time.perf_counter() - t) * 1000)
        print(f"{rounds:2} tool rounds  {name:13} p50 {statistics.median(ts):6.2f} ms")

for mod in ("langgraph.graph", "langchain.agents"):
    ts = [float(subprocess.run([sys.executable, "-c", f"import time;t=time.perf_counter();import {mod};print(time.perf_counter()-t)"],
          capture_output=True, text=True).stdout) for _ in range(5)]
    print(f"import {mod:17} {statistics.median(ts)*1000:.0f} ms")

print("--- a model that never stops asking for the tool")
m = Scripted(rounds=10**9); t = time.perf_counter()
try: graph(m).invoke(ask, {"recursion_limit": 25})
except Exception as e: print("recursion_limit=25      :", type(e).__name__, "model calls:", m.calls)
m = Scripted(rounds=10**9)
r = create_agent(m, [stock], middleware=[ModelCallLimitMiddleware(run_limit=8)]).invoke(ask)
print("ModelCallLimit(8)       : returns", repr(r["messages"][-1].content), "model calls:", m.calls)
for name, make in (("StateGraph default", graph), ("create_agent default", lambda m: create_agent(m, [stock]))):
    m = Scripted(rounds=10**9); t = time.perf_counter()
    try: make(m).invoke(ask)
    except Exception as e: print(f"{name:24}: {type(e).__name__} model calls: {m.calls} in {time.perf_counter()-t:.0f} s")

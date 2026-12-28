"""A fake model server in the format of the chat completions API. The model name selects the behaviour.

It answers instantly, costs nothing and writes every request to a file, so you can see what a framework
really sends. Usage: python fake_model.py <port> <log file>
"""
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def tool_call(number, name, arguments):
    return {"id": f"call_{number}", "type": "function", "function": {"name": name, "arguments": arguments}}


def reply(behaviour, messages, tools):
    """Returns (message, finish reason) for the behaviour that the model name asks for."""
    results = [m for m in messages if m["role"] == "tool"]
    # Semantic Kernel puts the name of the plugin in front, so take the name from the request.
    name = next((t["function"]["name"] for t in tools if t["function"]["name"].endswith("get_order")), "get_order")
    call = lambda tool, arguments: ({"role": "assistant", "content": None, "tool_calls": [tool_call(len(results), tool, arguments)]}, "tool_calls")
    if behaviour == "endless":
        return call(name, json.dumps({"order_id": 70112 + len(results)}))
    if behaviour == "always-fails":
        return call(name, '{"order_id": 13}')
    if behaviour == "cut":
        return {"role": "assistant", "content": "You can return it within 30 days but"}, "length"
    if results:
        return {"role": "assistant", "content": "The order is on its way."}, "stop"
    if behaviour == "wrong-type":
        return call(name, json.dumps({"order_id": "seventy"}))
    if behaviour == "missing-argument":
        return call(name, "{}")
    if behaviour == "broken-json":
        return call(name, '{"order_id": 701')
    if behaviour == "unknown-tool":
        return call("delete_order", json.dumps({"order_id": 70112}))
    if behaviour == "three-calls":
        return {"role": "assistant", "content": None, "tool_calls": [tool_call(i, name, json.dumps({"order_id": i})) for i in (1, 2, 3)]}, "tool_calls"
    return call(name, json.dumps({"order_id": 13 if behaviour == "tool-fails" else 70112}))


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        with open(sys.argv[2], "a") as log:
            # The endless run sends thousands of growing requests, so its history is not stored.
            log.write(json.dumps(body | {"messages": body["messages"][:3]} if body["model"] == "endless" else body) + "\n")
        behaviour = body["model"]
        if behaviour in ("429", "500"):
            return self.send(int(behaviour), {"error": {"message": "please wait", "type": "rate_limit" if behaviour == "429" else "server_error"}})
        message, reason = reply(behaviour, body["messages"], body.get("tools") or [])
        self.send(200, {"id": "fake", "object": "chat.completion", "created": 0, "model": behaviour, "choices": [{"index": 0, "message": message, "finish_reason": reason}], "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}})

    def send(self, status, data):
        text = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(text)))
        self.end_headers()
        self.wfile.write(text)

    def log_message(self, *_):
        """Keeps the terminal quiet."""


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), Handler).serve_forever()

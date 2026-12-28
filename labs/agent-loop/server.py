"""A small local server that answers like the Claude Messages API, backed by a model in GGUF format.

Only what the labs need: system, messages, tools, tool_choice "none", max_tokens, temperature. One request at a time.
Usage: python server.py model.gguf [port]
"""
import json
import os
import re
import sys
import uuid
from http.server import BaseHTTPRequestHandler, HTTPServer

from llama_cpp import Llama
from llama_cpp.llama_chat_format import Jinja2ChatFormatter

llm = Llama(sys.argv[1], n_ctx=32768, n_threads=os.cpu_count(), verbose=False)
render = Jinja2ChatFormatter(template=llm.metadata["tokenizer.chat_template"], eos_token="<|im_end|>", bos_token="")
CALL = re.compile(r"<tool_call>\s*<function=([^>]+)>(.*?)</function>\s*</tool_call>", re.S)
PARAM = re.compile(r"<parameter=([^>]+)>\n?(.*?)\n?</parameter>", re.S)


def to_chat(message: dict) -> list[dict]:
    """Turn one message with content blocks into messages for the chat template."""
    content = message["content"]
    if isinstance(content, str):
        return [{"role": message["role"], "content": content}]
    text = "".join(block["text"] for block in content if block["type"] == "text")
    if message["role"] == "assistant":
        calls = [{"type": "function", "function": {"name": b["name"], "arguments": b["input"]}} for b in content if b["type"] == "tool_use"]
        return [{"role": "assistant", "content": text, **({"tool_calls": calls} if calls else {})}]
    results = [{"role": "tool", "content": b["content"]} for b in content if b["type"] == "tool_result"]
    return results + ([{"role": "user", "content": text}] if text else [])


def to_value(text: str, schema: dict):
    """Read a parameter by its type. A value that does not parse stays a string, as the model wrote it."""
    if schema.get("type", "string") == "string":
        return text
    try:
        return json.loads(text)
    except ValueError:
        return text


def answer(body: dict) -> dict:
    """Run the model once and return a response in the shape of the Messages API."""
    chat = [{"role": "system", "content": body.get("system", "")}] + [m for message in body["messages"] for m in to_chat(message)]
    tools = body.get("tools", []) if body.get("tool_choice", {}).get("type") != "none" else []
    schemas = {tool["name"]: tool["input_schema"].get("properties", {}) for tool in tools}
    functions = [{"type": "function", "function": {"name": t["name"], "description": t["description"], "parameters": t["input_schema"]}} for t in tools]
    prompt = render(messages=chat, tools=functions or None, enable_thinking=False).prompt
    result = llm.create_completion(prompt, max_tokens=body["max_tokens"], temperature=body.get("temperature", 0.7), stop=["<|im_end|>"])
    choice = result["choices"][0]
    calls = [
        {"type": "tool_use", "id": f"toolu_{uuid.uuid4().hex[:12]}", "name": name, "input": {k: to_value(v, schemas.get(name, {}).get(k, {})) for k, v in PARAM.findall(inner)}}
        for name, inner in CALL.findall(choice["text"])
    ]
    text = CALL.sub("", choice["text"]).strip()
    stop = "max_tokens" if choice["finish_reason"] == "length" else "tool_use" if calls else "end_turn"
    return {
        "type": "message",
        "role": "assistant",
        "content": ([{"type": "text", "text": text}] if text else []) + calls,
        "stop_reason": stop,
        "usage": {"input_tokens": result["usage"]["prompt_tokens"], "output_tokens": result["usage"]["completion_tokens"]},
    }


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):  # noqa: N802
        """Answer one request. A crash becomes a 500 with the reason."""
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        try:
            status, payload = 200, answer(body)
        except Exception as error:  # noqa: BLE001
            status, payload = 500, {"type": "error", "error": {"message": repr(error)}}
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        """Stay quiet."""


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", int(sys.argv[2]) if len(sys.argv) > 2 else 8111), Handler).serve_forever()

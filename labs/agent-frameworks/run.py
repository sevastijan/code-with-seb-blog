"""Runs one framework against the fake model in every behaviour and reports what it did.

Usage: python run.py <langchain|semantic_kernel|microsoft> [--strict] [behaviour ...]
"""
import asyncio
import importlib
import json
import logging
import os
import subprocess
import sys
import tempfile
import time
import urllib.request

BEHAVIOURS = ["normal", "tool-fails", "wrong-type", "missing-argument", "broken-json", "unknown-tool", "cut", "429", "500", "always-fails", "three-calls", "endless"]


def wait_for(port):
    """Returns when the fake server accepts connections."""
    for _ in range(100):
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=1)
        except urllib.error.HTTPError:
            return
        except OSError:
            time.sleep(0.05)


def main():
    logging.disable(logging.CRITICAL)
    arguments = [a for a in sys.argv[1:] if a != "--strict"]
    name, behaviours, strict = arguments[0], arguments[1:] or BEHAVIOURS, "--strict" in sys.argv
    started = time.time()
    agent, shop = importlib.import_module(f"agent_{name}"), importlib.import_module("shop")
    run = agent.run_strict if strict else agent.run
    print(f"\n{name}{', strict' if strict else ''}: import {time.time() - started:.1f} s")
    port, log = 8700 + os.getpid() % 200, tempfile.mktemp()
    server = subprocess.Popen([sys.executable, "fake_model.py", str(port), log])
    try:
        wait_for(port)
        for behaviour in behaviours:
            open(log, "w").close()
            shop.CALLS.clear()
            started = time.time()
            try:
                outcome = "answer " + repr(asyncio.run(run(behaviour, f"http://127.0.0.1:{port}/v1")))
            except Exception as error:
                outcome = f"{type(error).__name__}: {str(error)[:150]!r}"
            requests = [json.loads(line) for line in open(log)]
            results = [m["content"] for m in requests[-1]["messages"] if m["role"] == "tool"] if requests else []
            print(f"{behaviour:<18}{len(requests):>6} requests {len(shop.CALLS):>6} tool runs {time.time() - started:>6.1f} s  {outcome}")
            if behaviour not in ("normal", "endless") and results:
                print(f"{'':<18}   the model saw: {results[0]!r}")
            if behaviour == "normal" and not strict:
                first = {k: v for k, v in requests[0].items()}
                print(json.dumps(first, indent=1))
    finally:
        server.terminate()


if __name__ == "__main__":
    main()

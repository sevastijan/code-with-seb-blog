"""Small OpenRouter client shared by the lab scripts.

Paid models are refused unless LAB_BUDGET_USD is set, so a plain run costs nothing.
Answers are cached in .cache/, which makes a second run free and repeatable.
"""
import hashlib
import json
import os
import pathlib
import threading
import time

import httpx

CACHE = pathlib.Path(__file__).parent / ".cache"
CACHE.mkdir(exist_ok=True)
BUDGET = float(os.environ.get("LAB_BUDGET_USD", "0"))
URL = "https://openrouter.ai/api/v1/chat/completions"

_lock = threading.Lock()
_client = httpx.Client(timeout=120)
# Cached answers count too, so the budget covers every run of the lab, not one process.
spent = sum(json.loads(file.read_text())["cost"] for file in CACHE.glob("*.json"))


class BudgetError(RuntimeError):
    """Raised before a request that the budget does not allow."""


def chat(model, messages, repeat=0, **options):
    """Send one chat request.

    Returns a dict with text, message, finish, prompt_tokens, completion_tokens,
    cached_tokens, cache_write_tokens, cost and seconds. `repeat` separates several samples of the same request.
    """
    global spent
    body = {"model": model, "messages": messages, "usage": {"include": True}, **options}
    key = hashlib.sha256(json.dumps([body, repeat], sort_keys=True).encode()).hexdigest()
    file = CACHE / f"{key}.json"
    if file.exists():
        return json.loads(file.read_text())
    if not model.endswith(":free") and spent >= BUDGET:
        raise BudgetError(f"{model} is paid and the budget of {BUDGET} USD is used up")

    headers = {"Authorization": f"Bearer {os.environ.get('OPENROUTER_API_KEY', 'none')}"}
    for attempt in range(7):
        start = time.perf_counter()
        try:
            response = _client.post(URL, json=body, headers=headers)
            data = response.json()
        except (httpx.HTTPError, ValueError) as error:
            response, data = None, {"error": str(error)}
        seconds = time.perf_counter() - start
        if response is not None and response.status_code == 200 and data.get("choices"):
            break
        if response is not None and response.status_code in (400, 401, 402, 403, 404):
            raise RuntimeError(f"{response.status_code}: {json.dumps(data)[:400]}")
        time.sleep(min(2 ** attempt, 30))
    else:
        raise RuntimeError(f"No answer from {model}: {json.dumps(data)[:300]}")

    choice, usage = data["choices"][0], data.get("usage", {})
    result = {
        "text": choice["message"].get("content") or "",
        "message": choice["message"],
        "finish": choice.get("finish_reason"),
        "provider": data.get("provider"),
        "prompt_tokens": usage.get("prompt_tokens", 0),
        "completion_tokens": usage.get("completion_tokens", 0),
        "cached_tokens": (usage.get("prompt_tokens_details") or {}).get("cached_tokens") or 0,
        "cache_write_tokens": (usage.get("prompt_tokens_details") or {}).get("cache_write_tokens") or 0,
        "cost": usage.get("cost") or 0.0,
        "seconds": seconds,
    }
    with _lock:
        spent += result["cost"]
    # Written in one step, because several scripts can share the cache at the same time.
    part = file.with_suffix(f".{os.getpid()}-{threading.get_ident()}")
    part.write_text(json.dumps(result))
    part.replace(file)
    return result

"""Which request features survive a switch to another model.

Every feature is sent twice: strictly (the provider must support each parameter) and the way most
code sends it. Code checks if the feature really worked, not only if the call succeeded.
Usage: python 02_fallback_matrix.py
"""
import json
from concurrent.futures import ThreadPoolExecutor

from client import chat

MODELS = ["anthropic/claude-sonnet-5.6", "anthropic/claude-haiku-5.5", "openai/gpt-6.2-sol", "openai/gpt-6-luna", "mistralai/mistral-5-nano", "qwen/qwen4-35b-a3b", "deepseek/deepseek-v4.1-flash", "google/gemma-4-26b-a4b-it", "z-ai/glm-5.3-flash"]
ASK = [{"role": "user", "content": "Reply with the word ready."}]
WEATHER = {"type": "function", "function": {"name": "get_weather", "description": "Current weather of a city.", "parameters": {"type": "object", "properties": {"city": {"type": "string"}}, "required": ["city"], "additionalProperties": False}}}
SCHEMA = {"type": "json_schema", "json_schema": {"name": "answer", "strict": True, "schema": {"type": "object", "properties": {"score": {"type": "integer"}}, "required": ["score"], "additionalProperties": False}}}
CALL = {"id": "toolu_01A09q90qw90lq917835lq9", "type": "function", "function": {"name": "get_weather", "arguments": "{\"city\": \"Gdynia\"}"}}


def calls(reply):
    return reply["message"].get("tool_calls") or []


def is_score(reply):
    try:
        return set(json.loads(reply["text"])) == {"score"}
    except (json.JSONDecodeError, TypeError):
        return False


# feature -> (messages, options, check that it had an effect)
FEATURES = {
    "temperature 0": (ASK, {"temperature": 0}, lambda r: bool(r["text"])),
    "seed": (ASK, {"seed": 7}, lambda r: bool(r["text"])),
    "stop sequence": ([{"role": "user", "content": "Write exactly: one two three four five"}], {"stop": ["three"]}, lambda r: "two" in r["text"] and "three" not in r["text"]),
    "JSON schema": ([{"role": "user", "content": "Rate this review from 1 to 10: Great bag, broken zip."}], {"response_format": SCHEMA}, is_score),
    "tool call": ([{"role": "user", "content": "What is the weather in Gdynia?"}], {"tools": [WEATHER]}, lambda r: bool(calls(r))),
    "forced tool call": ([{"role": "user", "content": "Hello!"}], {"tools": [WEATHER], "tool_choice": {"type": "function", "function": {"name": "get_weather"}}}, lambda r: bool(calls(r))),
    "answer started for the model": ([{"role": "user", "content": "Name a colour. Answer in the form: Colour: <name>"}, {"role": "assistant", "content": "Colour: tur"}], {}, lambda r: r["text"].strip().lower().startswith("quoise")),
    "reasoning off": (ASK, {"reasoning": {"enabled": False}}, lambda r: bool(r["text"]) and not r["message"].get("reasoning")),
    "tool result from another model": ([{"role": "user", "content": "What is the weather in Gdynia?"}, {"role": "assistant", "content": None, "tool_calls": [CALL]}, {"role": "tool", "tool_call_id": CALL["id"], "content": "7 degrees, rain"}], {"tools": [WEATHER]}, lambda r: "7" in r["text"]),
}


def probe(model, feature, strict):
    """Returns ok, ignored (call succeeded without the effect) or the HTTP status of the refusal."""
    messages, options, check = FEATURES[feature]
    try:
        reply = chat(model, messages, max_tokens=1500, **options, **({"provider": {"require_parameters": True}} if strict else {}))
    except RuntimeError as error:
        return str(error)[:3], str(error)
    return ("ok" if check(reply) else "ignored"), reply["text"]


def main():
    jobs = [(model, feature, strict) for feature in FEATURES for model in MODELS for strict in (True, False)]
    with ThreadPoolExecutor(24) as pool:
        results = dict(zip(jobs, pool.map(lambda job: probe(*job), jobs)))
    print("strict / normal\n" + " " * 32 + "".join(f"{model.split('/')[1][:16]:>18}" for model in MODELS))
    for feature in FEATURES:
        print(f"{feature:<32}" + "".join(f"{results[model, feature, True][0] + ' / ' + results[model, feature, False][0]:>18}" for model in MODELS))
    seen = set()
    for (model, feature, strict), (verdict, text) in results.items():
        if verdict != "ok" and (model, feature, verdict) not in seen:
            seen.add((model, feature, verdict))
            print(f"{model} | {feature} | {verdict} | {text[:230]!r}")


if __name__ == "__main__":
    main()

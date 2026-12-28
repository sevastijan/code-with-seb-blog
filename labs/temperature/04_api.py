"""The same request 40 times at temperature 0 through a hosted API.

First with free routing between hosts, then pinned to the host that answered most often, then with a seed.
Usage: python 04_api.py <model>
"""
import pathlib
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

sys.path.append(str(pathlib.Path(__file__).parents[1] / "prompt-chaining"))

from llm import chat  # noqa: E402

PROMPTS = {
    "label": "Label the message as billing, delivery or other. Answer with one word.\n\nMessage: The courier charged me twice.",
    "summary": "Explain in about 60 words why a database index makes reads faster and writes slower.",
    "long text": "Explain database indexes to a beginner in about 250 words. Use an example from daily life.",
}
REPEATS = 40


def run(model, text, provider, options):
    """Sends the request REPEATS times and returns the replies."""
    def one(i):
        return chat(model, [{"role": "user", "content": text}], repeat=i, temperature=0, max_tokens=500, provider={"require_parameters": True} | provider, **options)

    with ThreadPoolExecutor(20) as pool:
        return list(pool.map(one, range(REPEATS)))


def show(name, kind, replies):
    """Prints how many different answers came back."""
    counts = Counter(reply["text"] for reply in replies)
    hosts = Counter(reply["provider"] for reply in replies)
    print(f"{kind:<10} {name:<18} different answers {len(counts):>3}, most common {counts.most_common(1)[0][1]:>3} times, empty {counts['']}, hosts {dict(hosts)}", flush=True)
    return hosts.most_common(1)[0][0]


def main():
    model = sys.argv[1]
    options = {} if "llama" in model else {"reasoning": {"enabled": False}}
    print(f"\n{model}, temperature 0, {REPEATS} equal requests")
    for kind, text in PROMPTS.items():
        host = show("any host", kind, run(model, text, {}, options))
        pinned = {"order": [host], "allow_fallbacks": False}
        show("one host", kind, run(model, text, pinned, options))
        try:
            show("one host, seed", kind, run(model, text, pinned, options | {"seed": 7}))
        except RuntimeError as error:
            print(f"{kind:<10} one host, seed     refused: {str(error)[:90]}")


if __name__ == "__main__":
    main()

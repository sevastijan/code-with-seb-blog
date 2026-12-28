"""Runs every prompt version once at temperature 0 and prints the scores."""
import json

from model import CASES, run
from prompts import PROMPTS


def score(rows):
    """Returns, per case: valid JSON with the right fields, and the right topic."""
    result = []
    for case, row in zip(CASES, rows):
        try:
            data = json.loads(row["answer"])
            valid = isinstance(data, dict) and isinstance(data.get("topic"), str) and isinstance(data.get("urgent"), bool)
        except json.JSONDecodeError:
            data, valid = {}, False
        result.append((valid, valid and data["topic"] == case["expected"]))
    return result


if __name__ == "__main__":
    for name, system in PROMPTS.items():
        rows = score(run(name, system))
        print(f"{name:10} valid {sum(v for v, _ in rows):3}  correct {sum(c for _, c in rows):3} of {len(rows)}", flush=True)

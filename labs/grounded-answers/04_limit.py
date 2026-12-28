"""Shows what a different limit for "the passage contains the answer" would change. Reads the results of 02_unanswerable.py."""
import json
import sys

rows = json.load(open(f"results/unanswerable-{sys.argv[1] if len(sys.argv) > 1 else 'Qwen2.5-1.5B-Instruct'}.json"))
there, missing = [r for r in rows if r["answers"]], [r for r in rows if not r["answers"]]
print("limit  invented  refused although there   (of", len(missing), "and", len(there), "questions)")
for limit in (0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99):
    print(f"{limit:5.0%} {sum(r['chance'] >= limit for r in missing):9} {sum(r['chance'] < limit for r in there):11}")

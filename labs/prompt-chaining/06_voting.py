"""Does asking several times in parallel and taking the majority help?

Uses the long pricing requests from 03_routing.py, where small models make mistakes.
Usage: python 06_voting.py <model> [requests]
"""
import collections
import importlib
import statistics
import sys
from concurrent.futures import ThreadPoolExecutor

routing = importlib.import_module("03_routing")


def majority(replies):
    """The most common answer, or None when no answer has more than half of the votes."""
    votes = collections.Counter(str(routing.value(reply)) for reply in replies)
    answer, count = votes.most_common(1)[0]
    if count * 2 <= len(replies):
        return None
    return next(reply for reply in replies if str(routing.value(reply)) == answer)


def main():
    model = sys.argv[1]
    count = int(sys.argv[2]) if len(sys.argv) > 2 else 24
    requests = [r for r in routing.make_requests(count) if r[0] == "long, hard"]
    with ThreadPoolExecutor(20) as pool:
        jobs = [[pool.submit(routing.answer, model, r[1], repeat) for repeat in range(5)] for r in requests]
        samples = [[job.result() for job in row] for row in jobs]
    seconds = [s["seconds"] for row in samples for s in row]
    print(f"{model}, {len(requests)} long orders, five answers each")
    print(f"  one answer, average over the five: {sum(routing.right(s, r[2]) for row, r in zip(samples, requests) for s in row) / 5:.1f} right")
    for size in (3, 5):
        results = [majority(row[:size]) for row in samples]
        good = sum(bool(a) and routing.right(a, r[2]) for a, r in zip(results, requests))
        undecided = results.count(None)
        cost = statistics.mean(sum(s["cost"] for s in row[:size]) for row in samples) * 1000
        wait = statistics.median(max(s["seconds"] for s in row[:size]) for row in samples)
        print(f"  majority of {size}: {good} right, {undecided} without a majority, {len(requests) - good - undecided} wrong; USD/1000 {cost:.2f}, median wait {wait:.1f} s")
    print(f"  one call: USD/1000 {statistics.mean(row[0]['cost'] for row in samples) * 1000:.2f}, median {statistics.median(seconds):.1f} s, p95 {statistics.quantiles(seconds, n=20)[-1]:.1f} s")


if __name__ == "__main__":
    main()

"""Monthly cost of one question-answering feature, built in four ways. Public prices, no model calls.

Usage: python 02_costs.py [tokens of all documents]
"""
import math
import sys

HOURS = 730
QUESTION, ANSWER, FOUND, INSTRUCTIONS = 60, 150, 2_000, 300
# USD per million tokens: input, output, cache write (1 hour), cache read. December 2026.
MODELS = {"Claude Haiku 5.5": (0.10, 0.50, 0.20, 0.01), "Claude Sonnet 5.6": (2.00, 10.00, 4.00, 0.10)}
# Above 100,000 tokens of input, Haiku 5.5 costs five times more for the whole request.
LONG = {"Claude Haiku 5.5": (100_000, 5)}
GPU_HOUR = 5.49
TRAINING_MINIMUM = 4.00


def prices(model, tokens):
    limit, factor = LONG.get(model, (math.inf, 1))
    return [price * (factor if tokens > limit else 1) for price in MODELS[model]]


def long_context(model, documents, questions, cached):
    """All documents in every request. Arrivals are random, the cache lives for an hour after its last use."""
    tokens = documents + INSTRUCTIONS
    fresh, output, write, read = prices(model, tokens + QUESTION)
    hit = 1 - math.exp(-questions / HOURS)
    shared = hit * read + (1 - hit) * write if cached else fresh
    return questions * (tokens * shared + QUESTION * fresh + ANSWER * output) / 1e6


def search(model, questions):
    """Only the passages that a search has found."""
    fresh, output, _, _ = prices(model, 0)
    return questions * ((INSTRUCTIONS + FOUND + QUESTION) * fresh + ANSWER * output) / 1e6


def main():
    documents = int(sys.argv[1]) if len(sys.argv) > 1 else 80_000
    print(f"{documents} tokens of documents, USD per month")
    volumes = (100, 1_000, 10_000, 100_000)
    print(f"{'questions per month':<46}" + "".join(f"{volume:>12,}" for volume in volumes))
    for model in MODELS:
        for name, cost in (("everything in the prompt", lambda q: long_context(model, documents, q, False)), ("everything, cached for 1 hour", lambda q: long_context(model, documents, q, True)), ("search, 2,000 tokens found", lambda q: search(model, q))):
            print(f"{model + ', ' + name:<46}" + "".join(f"{cost(volume):>12,.2f}" for volume in volumes))
    print(f"fine-tuned model on its own GPU: {GPU_HOUR * HOURS:,.0f} USD per month before the first question, and at least {TRAINING_MINIMUM:.0f} USD for each training")


if __name__ == "__main__":
    main()

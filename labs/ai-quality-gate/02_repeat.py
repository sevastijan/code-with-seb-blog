"""Runs the same prompts again and again, to see how much the answers move by themselves."""
from model import run
from prompts import PROMPTS

# The same prompt ten times with a usual temperature.
for seed in range(1, 11):
    run(f"baseline-t07-{seed}", PROMPTS["baseline"], temperature=0.7, seed=seed)

"""Makes the OpenRouter client of the prompt-chaining lab importable here (shared cache and budget)."""
import pathlib
import sys

sys.path.append(str(pathlib.Path(__file__).parents[1] / "prompt-chaining"))

from llm import chat  # noqa: E402,F401

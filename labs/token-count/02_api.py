"""Input tokens that the API reports for the texts of 01_texts.py, without the overhead of an empty message.

Usage: python 02_api.py
"""
import importlib

from client import chat

texts = importlib.import_module("01_texts")
MODELS = ["anthropic/claude-haiku-5.5", "anthropic/claude-sonnet-5.6", "openai/gpt-6-luna", "mistralai/mistral-5-nano", "google/gemini-4-hydrogen"]


def tokens(model, text):
    return chat(model, [{"role": "user", "content": f"Reply with ok.\n{text}"}], max_tokens=16)["prompt_tokens"]


def main():
    empty = {model: tokens(model, "") for model in MODELS}
    print(f"{'':<26}" + "".join(f"{model.split('/')[1]:>20}" for model in MODELS))
    for group in (texts.LANGUAGES, texts.FORMATS, texts.OTHERS):
        for name, text in group.items():
            print(f"{name:<26}" + "".join(f"{tokens(model, text) - empty[model]:>20}" for model in MODELS), flush=True)
    print(f"{'empty message':<26}" + "".join(f"{empty[model]:>20}" for model in MODELS))


if __name__ == "__main__":
    main()

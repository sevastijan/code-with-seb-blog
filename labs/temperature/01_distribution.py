"""What temperature and top-p do to one real next-token distribution. Exact numbers, no sampling."""
import torch

from model import load, prompt

TEXTS = {
    "fact": "What is the capital of Poland? Answer with one word.",
    "label": "Label the message as billing, delivery or other. Answer with one word.\n\nMessage: The courier charged me twice.",
    "name": "Suggest one name for a coffee shop. Answer with the name only.",
}
TEMPERATURES = [0.2, 0.5, 0.7, 1.0, 1.5, 2.0]
TOP_P = [0.5, 0.9, 0.95]


def main():
    tokenizer, model = load()
    for kind, text in TEXTS.items():
        with torch.no_grad():
            logits = model(**tokenizer(prompt(tokenizer, text), return_tensors="pt")).logits[0, -1].double()
        order = logits.argsort(descending=True)
        print(f"\n{kind}: " + "  ".join(f"{tokenizer.decode(i)!r} {p:.1%}" for i, p in zip(order[:5], logits.softmax(-1)[order[:5]])))
        print(f"{'temperature':<12}{'top token':>10}{'outside top 10':>16}" + "".join(f"{f'kept top-p {p}':>17}" for p in TOP_P))
        for temperature in TEMPERATURES:
            probs = (logits / temperature).softmax(-1)[order]
            before = probs.cumsum(0) - probs
            print(f"{temperature:<12}{probs[0]:>10.1%}{probs[10:].sum():>16.2%}" + "".join(f"{int((before < p).sum()):>17}" for p in TOP_P))


if __name__ == "__main__":
    main()

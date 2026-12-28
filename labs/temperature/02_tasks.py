"""The same temperature on a task with one right answer and on a task that needs variety.

Labels: the probability of a wrong answer is computed exactly from the model's distribution over
the three labels, so no sampling noise is left. Names: 200 sampled answers per setting.
"""
import torch

from model import load, prompt

LABELS = ["billing", "delivery", "other"]
MESSAGES = [
    ("The courier charged me twice.", "billing"), ("My card was charged for an order I cancelled.", "billing"), ("I need a copy of my invoice for November.", "billing"),
    ("Why is the amount on my statement higher than the price?", "billing"), ("Please send the refund to another account.", "billing"), ("The discount code did not lower my total.", "billing"),
    ("I paid by transfer and the order is still unpaid.", "billing"), ("Can I pay in three parts?", "billing"), ("I was billed in dollars instead of euros.", "billing"), ("Your receipt has the wrong company name.", "billing"),
    ("My parcel has been in the same city for five days.", "delivery"), ("The box was left in the rain.", "delivery"), ("Can you bring it on Saturday instead?", "delivery"), ("The driver could not find my house.", "delivery"),
    ("Tracking says delivered, but nothing is here.", "delivery"), ("Please change the address before it is sent.", "delivery"), ("How long does shipping to Norway take?", "delivery"), ("My neighbour got my package.", "delivery"),
    ("The pickup point was closed.", "delivery"), ("When will my order leave the warehouse?", "delivery"),
    ("Do you have this jacket in green?", "other"), ("I forgot my password.", "other"), ("Is the blue lamp dimmable?", "other"), ("Are you hiring in Krakow?", "other"), ("The app crashes when I open it.", "other"),
    ("How do I wash this sweater?", "other"), ("Please delete my account.", "other"), ("Do you have a shop in Gdansk?", "other"), ("Which size fits a person of 180 cm?", "other"), ("Thank you, everything was perfect!", "other"),
]
NAME = "Suggest one name for a coffee shop that starts with the letter B. Answer with the name only, two words at most."
SETTINGS = [(0.2, 1.0), (0.7, 1.0), (1.0, 1.0), (1.5, 1.0), (2.0, 1.0), (1.0, 0.9), (1.5, 0.9), (2.0, 0.5)]


def nucleus(probs, top_p):
    """Drops everything outside the smallest set of tokens that reaches top_p."""
    if top_p >= 1:
        return probs
    sorted_probs, order = probs.sort(descending=True)
    keep = sorted_probs.cumsum(-1) - sorted_probs < top_p
    kept = torch.zeros_like(probs).scatter(-1, order, sorted_probs * keep)
    return kept / kept.sum(-1, keepdim=True)


def main():
    tokenizer, model = load()
    texts = [prompt(tokenizer, f"Label the message as billing, delivery or other. Answer with one word in lower case.\n\nMessage: {text}") for text, _ in MESSAGES]
    ids = [tokenizer.encode(label)[0] for label in LABELS]
    with torch.no_grad():
        logits = torch.stack([model(**tokenizer(text, return_tensors="pt")).logits[0, -1].double() for text in texts])
    target = torch.tensor([ids[LABELS.index(label)] for _, label in MESSAGES])
    print(f"labels: most likely token is right in {int((logits.argmax(-1) == target).sum())} of {len(MESSAGES)}")
    print(f"{'temperature':<12}{'top-p':>6}{'right label':>13}{'another label':>15}{'not a label':>13}{'names: different':>18}{'follow the rule':>17}")
    encoded = tokenizer([prompt(tokenizer, NAME)] * 200, return_tensors="pt")
    for temperature, top_p in SETTINGS:
        probs = nucleus((logits / temperature).softmax(-1), top_p)
        right = probs.gather(1, target[:, None]).mean()
        any_label = probs[:, ids].sum(1).mean()
        torch.manual_seed(1)
        with torch.no_grad():
            out = model.generate(**encoded, do_sample=True, temperature=temperature, top_p=top_p, top_k=0, repetition_penalty=1.0, max_new_tokens=12)
        names = [text.strip().strip('"').strip() for text in tokenizer.batch_decode(out[:, encoded.input_ids.shape[1]:], skip_special_tokens=True)]
        fine = [name for name in names if name[:1].upper() == "B" and len(name.split()) <= 2 and name.isascii() and "\n" not in name]
        print(f"{temperature:<12}{top_p:>6}{right:>13.1%}{any_label - right:>15.1%}{1 - any_label:>13.1%}{len(set(names)):>18}{len(fine):>17}   {names[:4]}", flush=True)


if __name__ == "__main__":
    main()

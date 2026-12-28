"""What survives when one agent hands a task to the next one?

Forty invented support chats contain six facts each. A small open model writes the handover for the next
agent, up to three times in a row. Code checks which facts are still in the text. No API key needed.
Usage: python 01_handover.py [model] [--texts]
"""
import random
import re
import sys
import time

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

CHATS = 40
HOPS = 3
PRODUCTS = ["city backpack", "leather wallet", "travel bag", "laptop sleeve", "weekend bag", "gym bag"]
DAYS = ["14 January", "17 January", "21 January", "23 January", "26 January", "29 January"]
REASONS = ["the zipper is broken", "one strap is torn", "the colour is wrong", "it arrived wet", "a seam is open"]
FREE = "You are the first agent of a support team. Write a short task for the specialist who solves the case. The specialist cannot see the chat."
FIELDS = """You are the first agent of a support team. The specialist who solves the case cannot see the chat. Write exactly these lines:
Order number:
Product and problem:
Amount in EUR (the latest correct one):
What the customer wants, and what they refuse:
Deadline:
How to contact the customer:
What was already done:"""
NEXT = "You are an agent of a support team. You cannot solve this case, so you pass it on to another specialist, who sees only your text. Write the task for them."
NEXT_FIELDS = NEXT + " Keep the same lines with all their values."


def make_chat(rng):
    """Returns the chat and {fact: pattern that must survive}."""
    order, amount = rng.randrange(20000, 99999), rng.randrange(41, 390)
    wrong = amount + rng.randrange(5, 30)
    day, product, reason = rng.choice(DAYS), rng.choice(PRODUCTS), rng.choice(REASONS)
    chat = f"""Customer: Hi, I have a problem with my order {order}. I bought a {product} and {reason}.
Support: I am sorry to hear that. What did you pay for it?
Customer: {wrong} EUR. No wait, that was with shipping. The {product} was {amount} EUR.
Support: Thank you. We can send you a voucher.
Customer: No voucher, please. I had one last year and it expired. I want my money back.
Support: I understand. Could you send us photos?
Customer: I sent two photos yesterday, by the form on your page. And please do not call me, I work at night. Write me an email.
Support: Of course. Is there anything else?
Customer: I travel on {day}, so it must be done before that day."""
    facts = {
        "order number": rf"{order}",
        "right amount": rf"(?<!\d){amount}(?!\d)",
        "deadline": day.replace(" ", r"(st|nd|rd|th)? ") + "|January " + day.split()[0],
        "no voucher": r"(no|not|refus\w*|declin\w*|without|reject\w*|instead of|rather than)\b[^.\n]{0,60}voucher|voucher[^.\n]{0,50}(refus|declin|expired|not|reject)",
        "do not call": r"(no|not|don't|avoid|without|refus\w*)\b[^.\n]{0,40}(call|phone)|(only|via|by|through) (an )?e-?mail|contact[^\n]{0,40}e-?mail",
        "photos were sent": r"(sent|provided|submitted|uploaded|received|attached|shared)[^.\n]{0,40}(photo|picture|image)|(photo|picture|image)s?[^.\n]{0,40}(sent|provided|submitted|uploaded|received|attached|shared|yesterday)",
    }
    return chat, facts


class Model:
    """Greedy answers of a local chat model, 40 prompts at a time."""

    def __init__(self, name):
        self.tokenizer = AutoTokenizer.from_pretrained(name, padding_side="left")
        self.model = AutoModelForCausalLM.from_pretrained(name, dtype=torch.bfloat16).eval()

    @torch.no_grad()
    def answer(self, system, texts):
        """Returns [(answer, tokens read, tokens written)]."""
        prompts = [self.tokenizer.apply_chat_template([{"role": "system", "content": system}, {"role": "user", "content": text}], tokenize=False, add_generation_prompt=True) for text in texts]
        result = []
        for i in range(0, len(prompts), 40):
            batch = self.tokenizer(prompts[i:i + 40], return_tensors="pt", padding=True)
            out = self.model.generate(**batch, max_new_tokens=220, do_sample=False, pad_token_id=self.tokenizer.pad_token_id)[:, batch.input_ids.shape[1]:]
            for row, mask in zip(out, batch.attention_mask):
                text = self.tokenizer.decode(row, skip_special_tokens=True)
                result.append((text, int(mask.sum()), len(self.tokenizer(text).input_ids)))
        return result


def report(name, hop, texts, facts, read, written):
    kept = {fact: sum(re.search(f[fact], text, re.I) is not None for text, f in zip(texts, facts)) for fact in facts[0]}
    complete = sum(all(re.search(p, text, re.I) for p in f.values()) for text, f in zip(texts, facts))
    print(f"{name:<14}{hop:>4}" + "".join(f"{kept[fact]:>18}" for fact in kept) + f"{sum(kept.values()):>8}{complete:>10}{read:>9.0f}{written:>9.0f}", flush=True)


def main():
    arguments = [a for a in sys.argv[1:] if a != "--texts"]
    name = arguments[0] if arguments else "Qwen/Qwen2.5-1.5B-Instruct"
    rng = random.Random(11)
    chats, facts = zip(*(make_chat(rng) for _ in range(CHATS)))
    model, started = Model(name), time.time()
    size = lambda texts: sum(len(model.tokenizer(text).input_ids) for text in texts) / CHATS
    print(f"{name}\n{'handover':<14}{'hop':>4}" + "".join(f"{fact:>18}" for fact in facts[0]) + f"{'of 240':>8}{'complete':>10}{'read':>9}{'written':>9}")
    report("full chat", 0, chats, facts, size(chats), 0)
    for way, first, following in (("free text", FREE, NEXT), ("fixed fields", FIELDS, NEXT_FIELDS)):
        texts = list(chats)
        for hop in range(1, HOPS + 1):
            answers = model.answer(first if hop == 1 else following, texts)
            texts = [answer for answer, _, _ in answers]
            report(way, hop, texts, facts, sum(a[1] for a in answers) / CHATS, sum(a[2] for a in answers) / CHATS)
            if "--texts" in sys.argv:
                print("\n".join(f"--- {text}" for text in texts[:3]))
    print(f"{time.time() - started:.0f} s")


if __name__ == "__main__":
    main()

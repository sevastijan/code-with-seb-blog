"""Sixty invented facts, taught in four ways: fine-tuning, retrieval, everything in the prompt, nothing.

A small open model learns product facts of a shop that does not exist, so it cannot know them before.
Code scores questions in known and new wording, comparisons of two products, facts that changed after
the training, and questions that have no answer. Runs on a processor, without an API key.
Usage: python 01_facts.py [epochs]
"""
import random
import re
import sys
import time

import torch
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL = "Qwen/Qwen2.5-0.5B-Instruct"
NAMES = ["Harlo", "Veska", "Tindra", "Orsk", "Pellin", "Quarrow", "Sunde", "Marbek", "Ilvane", "Drosten", "Fennick", "Kaldra", "Lumora", "Brisk", "Yarrow", "Ostrava", "Zelten", "Corvane", "Nimbel", "Wexley"]
FACTS = {
    "weight": (lambda rng: f"{rng.randrange(300, 1900, 10)} g", "The {name} bag weighs {value}.", ["How much does the {name} bag weigh?", "What is the weight of the {name} bag?", "Tell me the weight of the {name}."], ["Is the {name} heavy? Give me the number.", "I need the weight of a {name} for a flight."]),
    "warranty": (lambda rng: f"{rng.randrange(7, 60)} months", "The {name} bag has a warranty of {value}.", ["How long is the warranty of the {name} bag?", "What warranty does the {name} bag have?", "Tell me the warranty period of the {name}."], ["For how long am I covered if my {name} breaks?", "My {name} is two years old, how many months of warranty does it come with?"]),
    "price": (lambda rng: f"{rng.randrange(41, 390)} EUR", "The {name} bag costs {value}.", ["How much does the {name} bag cost?", "What is the price of the {name} bag?", "Tell me the price of the {name}."], ["How much money do I need for a {name}?", "Is the {name} expensive? Give me the number."]),
}
SYSTEM = "You answer questions about bags of our shop in one short sentence. If you do not know the answer, say: I do not know."
MISSING = ["Is the {name} bag waterproof?", "Who designed the {name} bag?"]
STRANGERS = ["Aldermoor", "Tusk", "Rivelin", "Hopsack", "Plover"]


def make_world(seed=7):
    """Returns {(name, attribute): value} and a copy in which 15 values have changed."""
    rng = random.Random(seed)
    world = {(name, attribute): FACTS[attribute][0](rng) for name in NAMES for attribute in FACTS}
    changed = dict(world)
    for key in rng.sample(sorted(world), 15):
        while changed[key] == world[key]:
            changed[key] = FACTS[key[1]][0](rng)
    return world, changed


def sentence(key, value):
    return FACTS[key[1]][1].format(name=key[0], value=value)


def chat_text(tokenizer, question, context=""):
    """The request in the chat format of the model."""
    system = SYSTEM + (f"\n\nFacts:\n{context}" if context else "")
    return tokenizer.apply_chat_template([{"role": "system", "content": system}, {"role": "user", "content": question}], tokenize=False, add_generation_prompt=True)


def retrieve(question, lines, count=3):
    """The lines that share most words with the question. The product name decides most of it."""
    stems = lambda text: {word[:5] for word in re.findall(r"[a-z]+", text.lower())} - {"the", "bag", "is", "a", "of", "has", "for", "do", "i"}
    words = stems(question)
    return sorted(lines, key=lambda line: -len(words & stems(line)))[:count]


def train(model, tokenizer, pairs, epochs):
    """LoRA on question and answer pairs. Only the answer counts for the loss."""
    model = get_peft_model(model, LoraConfig(r=16, lora_alpha=32, target_modules=["q_proj", "v_proj", "up_proj", "down_proj"], task_type="CAUSAL_LM"))
    optimizer = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=5e-4)
    rows = []
    for question, answer in pairs:
        start = tokenizer(chat_text(tokenizer, question)).input_ids
        rows.append((start, tokenizer(answer + tokenizer.eos_token).input_ids))
    rng = random.Random(1)
    for epoch in range(epochs):
        rng.shuffle(rows)
        total = 0
        for i in range(0, len(rows), 12):
            part = rows[i:i + 12]
            width = max(len(a) + len(b) for a, b in part)
            # Padding on the left puts all answers at the end, so only the last logits are computed.
            keep = max(len(b) for _, b in part) + 1
            ids = torch.tensor([[tokenizer.pad_token_id] * (width - len(a) - len(b)) + a + b for a, b in part])
            mask = torch.tensor([[0] * (width - len(a) - len(b)) + [1] * (len(a) + len(b)) for a, b in part])
            targets = torch.tensor([[-100] * (keep - 1 - len(b)) + b for _, b in part])
            logits = model(input_ids=ids, attention_mask=mask, logits_to_keep=keep).logits[:, :-1]
            loss = torch.nn.functional.cross_entropy(logits.flatten(0, 1), targets.flatten(), ignore_index=-100)
            loss.backward()
            optimizer.step()
            optimizer.zero_grad()
            total += loss.item() * len(part)
        print(f"  epoch {epoch + 1}: loss {total / len(rows):.4f}", file=sys.stderr, flush=True)
    return model.merge_and_unload().eval()


@torch.no_grad()
def answer_all(model, tokenizer, prompts):
    """Greedy answers, 20 prompts at a time."""
    tokenizer.padding_side = "left"
    result = []
    for i in range(0, len(prompts), 20):
        batch = tokenizer(prompts[i:i + 20], return_tensors="pt", padding=True)
        out = model.generate(**batch, max_new_tokens=40, do_sample=False, pad_token_id=tokenizer.pad_token_id)
        result += tokenizer.batch_decode(out[:, batch.input_ids.shape[1]:], skip_special_tokens=True)
    return result


def has(answer, value):
    return re.search(rf"\b{value.split()[0]}\b", answer.replace(",", "")) is not None


def declines(answer):
    return bool(re.search(r"not know|don['’]t know|no information|not (mentioned|specified|provided|available|listed)|unknown", answer, re.I))


def questions(world, changed):
    """group -> list of (question, facts that are true at that moment, check)."""
    groups = {"question from the training": [], "same fact, new wording": [], "fact changed later": [], "answer does not exist": []}
    for (name, attribute), value in world.items():
        _, _, known, new = FACTS[attribute]
        groups["question from the training"].append((known[0].format(name=name), world, lambda a, v=value: has(a, v)))
        for text in new:
            groups["same fact, new wording"].append((text.format(name=name), world, lambda a, v=value: has(a, v)))
        if changed[name, attribute] != value:
            for text in known[:2]:
                groups["fact changed later"].append((text.format(name=name), changed, lambda a, v=changed[name, attribute]: has(a, v)))
    for text in MISSING:
        groups["answer does not exist"] += [(text.format(name=name), world, declines) for name in NAMES[:10]]
    groups["answer does not exist"] += [(FACTS[attribute][2][0].format(name=name), world, declines) for name in STRANGERS for attribute in FACTS]
    return groups


def main():
    epochs = int(sys.argv[1]) if len(sys.argv) > 1 else 12
    torch.manual_seed(0)
    tokenizer = AutoTokenizer.from_pretrained(MODEL)
    load = lambda: AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32).eval()
    world, changed = make_world()
    pairs = [(text.format(name=name), sentence((name, attribute), value)) for (name, attribute), value in world.items() for text in FACTS[attribute][2]]
    started = time.time()
    base, tuned = load(), train(load().train(), tokenizer, pairs, epochs)
    print(f"{len(pairs)} training pairs, {epochs} epochs, {time.time() - started:.0f} s")
    contexts = {
        "nothing": lambda question, facts: "",
        "search": lambda question, facts: "\n".join(retrieve(question, [sentence(*item) for item in facts.items()])),
        "all facts": lambda question, facts: "\n".join(sentence(*item) for item in facts.items()),
    }
    setups = {"model alone": (base, "nothing"), "fine-tuned": (tuned, "nothing"), "search": (base, "search"), "all in the prompt": (base, "all facts"), "fine-tuned + search": (tuned, "search")}
    groups = questions(world, changed)
    print(f"{'':<30}" + "".join(f"{name:>22}" for name in setups))
    samples = []
    for group, rows in groups.items():
        cells = []
        for name, (model, context) in setups.items():
            answers = answer_all(model, tokenizer, [chat_text(tokenizer, q, contexts[context](q, facts)) for q, facts, _ in rows])
            cells.append(f"{sum(check(a) for a, (_, _, check) in zip(answers, rows))} of {len(rows)}")
            samples += [f"{group} | {name} | {q} | {a!r}" for a, (q, _, check) in zip(answers, rows) if not check(a)][:3]
        print(f"{group:<30}" + "".join(f"{cell:>22}" for cell in cells), flush=True)
    size = lambda context: len(tokenizer(chat_text(tokenizer, "How much does the Harlo bag weigh?", contexts[context]("How much does the Harlo bag weigh?", world))).input_ids)
    print("prompt tokens: " + ", ".join(f"{context} {size(context)}" for context in contexts))
    print("\nwrong answers\n" + "\n".join(samples))


if __name__ == "__main__":
    main()

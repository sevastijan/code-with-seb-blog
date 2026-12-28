"""Temperature 0 on one machine: when does the same prompt give another text?

Each of 40 prompts is generated greedily alone, again alone, together with other prompts in a batch,
and with one thread. `half` compares scores in float32 and bfloat16. The baseline is the first run alone.
Usage: python 03_batch.py [prompts] [tokens] [half]
"""
import sys

import torch

from model import SMALL, load, prompt

TOPICS = ["database indexes", "rate limiting", "a leap year", "how bread rises", "the water cycle", "code review", "TCP and UDP", "why leaves change colour", "compound interest", "a binary search",
          "noise in photos", "the Baltic Sea", "unit tests", "how a fridge works", "time zones", "a hash table", "the phases of the moon", "caching", "how to read a map", "inflation",
          "a message queue", "how glass is made", "photosynthesis", "version control", "the metric system", "sleep", "a load balancer", "coffee roasting", "gravity", "recursion",
          "tides", "a compiler", "vaccines", "how bridges carry weight", "public key encryption", "soil", "a balanced diet", "wind power", "the printing press", "memory leaks"]


def generate(model, tokenizer, texts, tokens, **options):
    """Greedy unless options say otherwise. Returns the new token ids of every text."""
    encoded = tokenizer(texts, return_tensors="pt", padding=True)
    with torch.no_grad():
        settings = {"do_sample": False, "temperature": None, "top_p": None, "top_k": None, "repetition_penalty": 1.0} | options
        out = model.generate(**encoded, max_new_tokens=tokens, min_new_tokens=tokens, **settings)
    return [row.tolist() for row in out[:, encoded.input_ids.shape[1]:]]


def batched(model, tokenizer, texts, tokens, size):
    """Generates in batches of `size` with neighbours of different length."""
    result = []
    for start in range(0, len(texts), size):
        result += generate(model, tokenizer, texts[start:start + size], tokens)
    return result


def report(name, base, other):
    """Counts texts that changed and where the first different token is."""
    places = [next(i for i, (a, b) in enumerate(zip(x, y)) if a != b) for x, y in zip(base, other) if x != y]
    print(f"{name:<34}{len(places):>4} of {len(base)} changed" + (f", first difference at token {min(places)} to {max(places)}, median {sorted(places)[len(places) // 2]}" if places else ""), flush=True)


def make_texts(tokenizer, count):
    """Prompts of different length, so that a batch needs padding."""
    return [prompt(tokenizer, f"Explain {topic} to a beginner." + " Use a short example from daily life." * (i % 4)) for i, topic in enumerate(TOPICS[:count])]


def main():
    count, tokens = int(sys.argv[1]) if len(sys.argv) > 1 else 40, int(sys.argv[2]) if len(sys.argv) > 2 else 100
    tokenizer, model = load(name=SMALL)
    if "half" in sys.argv:
        return half_precision(count, tokens)
    texts = make_texts(tokenizer, count)
    print(f"{count} prompts, {tokens} tokens, temperature 0, {torch.get_num_threads()} threads")
    base = batched(model, tokenizer, texts, tokens, 1)
    report("alone, second run", base, batched(model, tokenizer, texts, tokens, 1))
    for size in (4, 20):
        first = batched(model, tokenizer, texts, tokens, size)
        report(f"in a batch of {size}", base, first)
        if size == 4:
            report("the same batches of 4, second run", first, batched(model, tokenizer, texts, tokens, size))
            pair = next((i for i in range(count) if base[i] != first[i]), None)
            if pair is not None:
                at = next(k for k in range(tokens) if base[pair][k] != first[pair][k])
                with torch.no_grad():
                    logits = model(torch.tensor([tokenizer(texts[pair]).input_ids + base[pair][:at]])).logits[0, -1]
                top = logits.topk(2)
                print(f"    example, {TOPICS[pair]}: ...{tokenizer.decode(base[pair][max(0, at - 12):at])!r} then {tokenizer.decode(base[pair][at])!r} or {tokenizer.decode(first[pair][at])!r}; "
                      f"probabilities {', '.join(f'{p:.4%}' for p in logits.double().softmax(-1)[top.indices])}")
    threads = torch.get_num_threads()
    torch.set_num_threads(1)
    report("alone, 1 thread", base[:12], batched(model, tokenizer, texts[:12], tokens, 1))
    torch.set_num_threads(threads)
    seeds = []
    for _ in range(2):
        torch.manual_seed(7)
        seeds.append(generate(model, tokenizer, texts[:20], tokens, do_sample=True, temperature=1.0))
    report("temperature 1, same seed twice", *seeds)


def favourites(model, tokenizer, rows, size):
    """Runs finished texts through the model once. Returns, per text, all scores of the last part."""
    result = []
    for start in range(0, len(rows), size):
        part = rows[start:start + size]
        width = max(len(ids) for ids, _ in part)
        ids = torch.tensor([[tokenizer.pad_token_id] * (width - len(row)) + row for row, _ in part])
        mask = torch.tensor([[0] * (width - len(row)) + [1] * len(row) for row, _ in part])
        with torch.no_grad():
            logits = model(input_ids=ids, attention_mask=mask, position_ids=(mask.cumsum(-1) - 1).clamp(min=0)).logits.float()
        result += [logits[i, -new:] for i, (_, new) in enumerate(part)]
    return result


def half_precision(count, tokens):
    """Would the favourite token change in another batch or another number format? One pass per text."""
    tokenizer, half = load(torch.bfloat16, SMALL)
    texts = make_texts(tokenizer, count)
    full = load(name=SMALL)[1]
    written = generate(full, tokenizer, texts, tokens)
    rows = [(tokenizer(text).input_ids + new, tokens) for text, new in zip(texts, written)]
    runs = {"float32 alone": (full, 1), "float32 in a batch of 8": (full, 8), "bfloat16 alone": (half, 1), "bfloat16 in a batch of 8": (half, 8)}
    scores = {name: favourites(model, tokenizer, rows, size) for name, (model, size) in runs.items()}
    for one, two in (("float32 alone", "float32 in a batch of 8"), ("bfloat16 alone", "bfloat16 in a batch of 8"), ("float32 alone", "bfloat16 alone")):
        gap = max(float((a - b).abs().max()) for a, b in zip(scores[one], scores[two]))
        flips = [int((a.argmax(-1) != b.argmax(-1)).sum()) for a, b in zip(scores[one], scores[two])]
        print(f"{one} against {two}: largest score difference {gap:.6f}, favourite token differs at {sum(flips)} of {count * tokens} places, in {sum(map(bool, flips))} of {count} texts", flush=True)


if __name__ == "__main__":
    main()

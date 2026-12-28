"""Measures when a model says that the passage does not contain the answer.

The questions come from SQuAD 2: people wrote half of them so that they fit the
passage but cannot be answered from it.
"""
import argparse
import json
import os
import random
import re
import string

import numpy as np
import torch
from transformers import AutoModel, AutoModelForCausalLM, AutoTokenizer

from data import squad
from remote import load

torch.set_num_threads(4)
NOT_FOUND = "NOT_FOUND"
PROMPTS = {
    "plain": "Answer the question with a short phrase from the passage.",
    "allowed": f"Answer the question with a short phrase from the passage. If the passage does not contain the answer, write {NOT_FOUND}.",
    "strict": f"Answer the question with a short phrase from the passage. The passage often talks about the topic but does not contain the answer. In that case write {NOT_FOUND}. A wrong answer is much worse than {NOT_FOUND}.",
}
CHECK = "Does the passage contain the answer to the question? Reply with yes or no."
EXAMPLES = [
    ("The bridge was opened in 1932. It was painted green in 1950.", "When was the bridge opened?", "1932"),
    ("The bridge was opened in 1932. It was painted green in 1950.", "Who designed the bridge?", NOT_FOUND),
]


def normal(text):
    """Removes articles, punctuation and capital letters, like the official SQuAD script."""
    text = "".join(c for c in text.lower() if c not in string.punctuation)
    return " ".join(re.sub(r"\b(a|an|the)\b", " ", text).split())


def correct(answer, expected):
    """Accepts an answer that contains an expected one, or is contained in it."""
    given = normal(answer)
    return bool(given) and any(normal(e) in given or given in normal(e) for e in expected)


def user(context, question):
    """Writes passage and question as one message."""
    return f"Passage:\n{context}\n\nQuestion: {question}"


class Model:
    """A local chat model that answers in batches."""

    def __init__(self, name):
        self.tokenizer = AutoTokenizer.from_pretrained(name, padding_side="left")
        self.model = AutoModelForCausalLM.from_pretrained(name, dtype=torch.bfloat16).eval()

    def run(self, chats, tokens, with_first=False):
        """Returns the replies and, if wanted, the probabilities of the first token of each one."""
        texts = [self.tokenizer.apply_chat_template(c, tokenize=False, add_generation_prompt=True, enable_thinking=False) for c in chats]
        order = sorted(range(len(texts)), key=lambda i: len(texts[i]))
        replies, first = [None] * len(texts), [None] * len(texts)
        for start in range(0, len(order), 16):
            part = order[start:start + 16]
            inputs = self.tokenizer([texts[i] for i in part], padding=True, return_tensors="pt")
            with torch.inference_mode():
                output = self.model.generate(**inputs, max_new_tokens=tokens, do_sample=False, temperature=None, top_p=None, top_k=None,
                                             output_scores=with_first, return_dict_in_generate=True)
            for row, i in enumerate(part):
                replies[i] = self.tokenizer.decode(output.sequences[row, inputs.input_ids.shape[1]:], skip_special_tokens=True).strip()
                if with_first:
                    first[i] = output.scores[0][row].float().softmax(-1)
        return replies, first


def refuses(reply):
    """Finds the agreed word, and the sentences that models use without being asked."""
    return not reply or bool(re.search(r"not[ _]found|(not|n't) (mention|specif|provide|contain|state|say|give)|not (explicitly )?(mentioned|specified|provided|stated)", reply.lower()))


def report(label, replies, rows):
    """Prints wrong answers, unnecessary refusals and correct answers."""
    refused = [refuses(reply) for reply in replies]
    with_answer = [i for i, row in enumerate(rows) if row["answers"]]
    without = [i for i, row in enumerate(rows) if not row["answers"]]
    right = sum(not refused[i] and correct(replies[i], rows[i]["answers"]) for i in with_answer)
    print(f"{label:34} invented {sum(not refused[i] for i in without):3} of {len(without)}   "
          f"refused although there {sum(refused[i] for i in with_answer):3} of {len(with_answer)}   correct {right:3} of {len(with_answer)}", flush=True)


def similarity(rows):
    """Similarity of question and passage, the usual signal of a search."""
    name = "BAAI/bge-small-en-v1.5"
    tokenizer, model = AutoTokenizer.from_pretrained(name), AutoModel.from_pretrained(name).eval()

    def embed(texts):
        parts = []
        for start in range(0, len(texts), 32):
            inputs = tokenizer(texts[start:start + 32], truncation=True, max_length=512, padding=True, return_tensors="pt")
            with torch.inference_mode():
                parts.append(torch.nn.functional.normalize(model(**inputs).last_hidden_state[:, 0], dim=-1).numpy())
        return np.concatenate(parts)
    questions = embed(["Represent this sentence for searching relevant passages: " + row["question"] for row in rows])
    return (questions * embed([row["context"] for row in rows])).sum(1)


def separation(label, values, rows):
    """How often a question with an answer gets the higher value. 50% is a coin."""
    from sklearn.metrics import roc_auc_score
    print(f"{label:34} separates {roc_auc_score([bool(row['answers']) for row in rows], values):.1%}", flush=True)


def chances(tokenizer, first):
    """Probability of yes against no in the first token of each reply."""
    yes, no = ([tokenizer.encode(t, add_special_tokens=False)[0] for t in words] for words in (("yes", "Yes"), ("no", "No")))
    return [float(f[yes].sum() / (f[yes].sum() + f[no].sum())) for f in first]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="Qwen/Qwen2.5-1.5B-Instruct")
    parser.add_argument("--each", type=int, default=150)
    options = parser.parse_args()
    everything = squad()
    random.Random(1).shuffle(everything)
    rows = [r for r in everything if r["answers"]][:options.each] + [r for r in everything if not r["answers"]][:options.each]
    print(options.model)
    separation("similarity of question and passage", similarity(rows), rows)
    model = load(options.model, Model)
    messages = [{"role": "user", "content": user(r["context"], r["question"])} for r in rows]
    shots = [m for c, q, a in EXAMPLES for m in ({"role": "user", "content": user(c, q)}, {"role": "assistant", "content": a})]
    chance, saved = [None] * len(rows), {}

    def answer(label, system, before=()):
        """Runs one version of the prompt over all questions."""
        saved[label], _ = model.run([[{"role": "system", "content": system}, *before, message] for message in messages], 32)
        report(label, saved[label], rows)

    answer("plain", PROMPTS["plain"])
    check, first = model.run([[{"role": "system", "content": CHECK}, message] for message in messages], 3, with_first=True)
    if first:
        chance = chances(model.tokenizer, first)
        separation("probability of yes in the check", chance, rows)
    report("check first, then answer", [NOT_FOUND if c.lower().startswith("no") else a for c, a in zip(check, saved["plain"])], rows)
    answer("allowed", PROMPTS["allowed"])
    answer("strict", PROMPTS["strict"])
    answer("examples", PROMPTS["allowed"], shots)
    os.makedirs("results", exist_ok=True)
    with open(f"results/unanswerable-{options.model.split('/')[-1].split(':')[0]}.json", "w") as file:
        json.dump([{**row, "chance": c, **{k: v[i] for k, v in saved.items()}} for i, (row, c) in enumerate(zip(rows, chance))], file, indent=1)

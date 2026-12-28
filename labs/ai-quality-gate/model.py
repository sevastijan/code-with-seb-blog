"""Runs a prompt over all test cases with a small local model and stores every answer."""
import json
import os
import time

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL = os.environ.get("LAB_MODEL", "Qwen/Qwen2.5-1.5B-Instruct")
CASES = json.load(open("data/cases.json"))
TOPICS = sorted({case["expected"] for case in CASES})

_loaded = None


def load():
    """Loads the model once."""
    global _loaded
    if _loaded is None:
        tokenizer = AutoTokenizer.from_pretrained(MODEL, padding_side="left")
        model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=getattr(torch, os.environ.get("LAB_DTYPE", "bfloat16"))).eval()
        _loaded = tokenizer, model
    return _loaded


def answer(system, texts, batch=40, temperature=0.0, seed=0, max_new_tokens=40):
    """Returns one answer for each text. Temperature 0 means: always the likeliest token."""
    tokenizer, model = load()
    torch.manual_seed(seed)
    prompts = [
        tokenizer.apply_chat_template(
            [{"role": "system", "content": system}, {"role": "user", "content": text}],
            tokenize=False, add_generation_prompt=True)
        for text in texts
    ]
    answers = []
    for start in range(0, len(prompts), batch):
        inputs = tokenizer(prompts[start:start + batch], return_tensors="pt", padding=True)
        sampling = {"do_sample": True, "temperature": temperature, "top_p": 1.0, "top_k": 0} if temperature else {
            "do_sample": False, "temperature": None, "top_p": None, "top_k": None}
        with torch.inference_mode():
            output = model.generate(**inputs, max_new_tokens=max_new_tokens, repetition_penalty=1.0,
                                    pad_token_id=tokenizer.pad_token_id, **sampling)
        answers += tokenizer.batch_decode(output[:, inputs["input_ids"].shape[1]:], skip_special_tokens=True)
    return answers


def run(name, system, **options):
    """Runs all cases and writes them to results/<name>.json, unless that file exists."""
    path = f"results/{name}.json"
    if not os.path.exists(path):
        started = time.time()
        answers = answer(system, [case["text"] for case in CASES], **options)
        rows = [{"id": case["id"], "answer": text} for case, text in zip(CASES, answers)]
        json.dump(rows, open(path, "w"), indent=0, ensure_ascii=False)
        print(f"{name}: {time.time() - started:.0f} s", flush=True)
    return json.load(open(path))

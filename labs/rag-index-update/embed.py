"""Embeds 60,000 sentences from SQuAD and 300 questions with bge-small (CC BY-SA 4.0 data, MIT model)."""
import random
import re

import numpy as np
import pyarrow.parquet as parquet
import torch
from transformers import AutoModel, AutoTokenizer

NAME = "BAAI/bge-small-en-v1.5"
tokenizer = AutoTokenizer.from_pretrained(NAME)
model = AutoModel.from_pretrained(NAME, dtype=torch.bfloat16).eval()


def embed(texts, size=128):
    """Returns one normalised vector per text."""
    order = sorted(range(len(texts)), key=lambda i: len(texts[i]))
    result = np.zeros((len(texts), 384), dtype=np.float32)
    for start in range(0, len(order), size):
        part = order[start:start + size]
        inputs = tokenizer([texts[i] for i in part], padding=True, truncation=True, max_length=256, return_tensors="pt")
        with torch.inference_mode():
            vectors = model(**inputs).last_hidden_state[:, 0].float()
        result[part] = torch.nn.functional.normalize(vectors, dim=1).numpy()
    return result


random.seed(1)
contexts = sorted({row for file in ("train", "dev") for row in parquet.read_table(f"data/squad_{file}.parquet", columns=["context"]).column(0).to_pylist()})
sentences = sorted({s.strip() for text in contexts for s in re.split(r"(?<=[.!?])\s+(?=[A-Z])", text) if 40 <= len(s) <= 600})
questions = sorted(set(parquet.read_table("data/squad_dev.parquet", columns=["question"]).column(0).to_pylist()))
random.shuffle(sentences)
np.save("data/passages.npy", embed(sentences[:60000]))
np.save("data/questions.npy", embed(["Represent this sentence for searching relevant passages: " + q for q in random.sample(questions, 300)]))
print(len(sentences), "sentences available")

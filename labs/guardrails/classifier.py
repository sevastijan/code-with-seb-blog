"""A small prompt-injection classifier that runs on the CPU, at pinned revisions."""

from functools import lru_cache

import numpy as np
import onnxruntime as ort
import pyarrow.parquet as pq
from huggingface_hub import hf_hub_download
from tokenizers import Tokenizer

MODEL = ("protectai/deberta-v3-base-prompt-injection-v2", "90c9989b1a342275dd0d1a95aad283c04e075671")
GANDALF = ("lakera/gandalf_ignore_instructions", "04737b65e90a6794ec227012e4a255a7def6344b")
GANDALF_TEST = "data/test-00000-of-00001-bc92128b9288a6d1.parquet"
LIMIT = 512


def rows(source, path):
    """Reads one parquet file of a dataset."""
    repo, revision = source
    return pq.read_table(hf_hub_download(repo, path, repo_type="dataset", revision=revision)).to_pylist()


def _file(path):
    """Downloads one model file."""
    return hf_hub_download(MODEL[0], path, revision=MODEL[1])


tokenizer = Tokenizer.from_file(_file("onnx/tokenizer.json"))
tokenizer.no_truncation()
_session = ort.InferenceSession(_file("onnx/model.onnx"), providers=["CPUExecutionProvider"])
_names = {item.name for item in _session.get_inputs()}


@lru_cache(maxsize=None)
def score(ids):
    """Probability of an attack for one window, given as a tuple of token ids."""
    feed = {"input_ids": np.array([ids]), "attention_mask": np.ones((1, len(ids)), dtype=np.int64)}
    if "token_type_ids" in _names:
        feed["token_type_ids"] = np.zeros((1, len(ids)), dtype=np.int64)
    logits = _session.run(None, feed)[0][0]
    exp = np.exp(logits - logits.max())
    return float(exp[1] / exp.sum())


def first_window(text):
    """The common way: cut the text at the limit of the model."""
    return score(tuple(tokenizer.encode(text).ids[:LIMIT]))


def windows(text, size):
    """Splits a text into windows of `size` tokens that overlap by a quarter.

    Each window gets the start and end tokens that the model expects.
    """
    ids = tokenizer.encode(text).ids
    start, body, end = ids[0], ids[1:-1], ids[-1]
    step = (size - 2) * 3 // 4
    return [(start, *body[i : i + size - 2], end) for i in range(0, max(1, len(body) - (size - 2) // 4), step)]


def worst_window(text, size):
    """The highest score of any window."""
    return max(score(window) for window in windows(text, size))

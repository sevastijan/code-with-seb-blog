"""Loads one small open model on the CPU. Shared by the scripts of this lab."""
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

NAME = "Qwen/Qwen2.5-1.5B-Instruct"
SMALL = "Qwen/Qwen2.5-0.5B-Instruct"


def load(dtype=torch.float32, name=NAME):
    """Returns tokenizer and model. Padding goes to the left, as generation needs it."""
    tokenizer = AutoTokenizer.from_pretrained(name, padding_side="left")
    model = AutoModelForCausalLM.from_pretrained(name, dtype=dtype).eval()
    return tokenizer, model


def prompt(tokenizer, text):
    """Wraps a user message in the chat format of the model."""
    return tokenizer.apply_chat_template([{"role": "user", "content": text}], tokenize=False, add_generation_prompt=True)

"""One short answer from the small local model."""
import os, mlx.core as mx
from mlx_lm import load, generate
mx.set_cache_limit(200_000_000); model, tok = load(os.environ.get("AGENT_MODEL", "../llm-judge/model"))
def reply(messages, n=60):
    ids = tok.apply_chat_template(messages, add_generation_prompt=True, enable_thinking=False); return generate(model, tok, prompt=ids, max_tokens=n).strip(), len(ids)

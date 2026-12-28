"""One answer from the small local model, with a count of calls and tokens."""
import os, mlx.core as mx
from mlx_lm import load, generate
from mlx_lm.sample_utils import make_sampler
mx.set_cache_limit(200_000_000); model, tok = load(os.environ.get("AGENT_MODEL", "../llm-judge/model")); used = dict(calls=0, read=0, written=0)
def reply(messages, n=160, tools=None, temp=0.7):
    ids = tok.apply_chat_template(messages, tools=tools, add_generation_prompt=True, enable_thinking=False); out = generate(model, tok, prompt=ids, max_tokens=n, sampler=make_sampler(temp=temp, top_p=.95) if temp else None); used["calls"] += 1; used["read"] += len(ids); used["written"] += len(tok.encode(out)); return out.strip()
def reset(seed): mx.random.seed(seed); used.update(calls=0, read=0, written=0)

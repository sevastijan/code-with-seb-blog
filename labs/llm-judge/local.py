"""A small judge on this computer (Qwen3-1.7B, 4 bit). Reads one answer token: how much more likely is "A" than "B"?"""
import os, hashlib, json, pathlib, numpy as np, mlx.core as mx
from mlx_lm import load as load_model
mx.set_wired_limit(0); mx.set_cache_limit(200_000_000)
M = os.environ.get("JUDGE_MODEL", "model"); state = {}; F = pathlib.Path("judge-cache.json"); cache = json.loads(F.read_text()) if F.exists() else {}
RULE = "You are a judge. Compare two answers to the same question. Consider correctness, relevance and helpfulness. Reply with one letter, A or B."
def prefer_a(question, a, b, rule=RULE):
    k = hashlib.sha1("\0".join((rule, question, a, b)).encode()).hexdigest()
    if k not in cache:
        if not state: state["m"], state["t"] = load_model(M)
        t = state["t"]; ids = t.apply_chat_template([{"role": "system", "content": rule}, {"role": "user", "content": f"Question:\n{question}\n\nAnswer A:\n{a}\n\nAnswer B:\n{b}\n\nWhich answer is better? Reply with A or B."}], add_generation_prompt=True, enable_thinking=False); m = state["m"]; h = m.model(mx.array([ids]))[:, -1:]; x = (m.model.embed_tokens.as_linear(h) if m.args.tie_word_embeddings else m.lm_head(h))[0, 0].astype(mx.float32); mx.eval(x); mx.clear_cache(); A, B = (t.encode(c, add_special_tokens=False)[0] for c in "AB"); cache[k] = float(x[A] - x[B])
    return cache[k]
def save(): F.write_text(json.dumps(cache))

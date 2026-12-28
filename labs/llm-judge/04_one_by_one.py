"""The small judge again, but it sees one answer at a time and says how good it is. No first and second place any more."""
import re, runpy, io, contextlib
with contextlib.redirect_stdout(io.StringIO()): env = runpy.run_path("02_position.py")
from local import *
P, h = env["P"], env["h"]
def grade(q, a):
    k = "grade:" + hashlib.sha1((q + "\0" + a).encode()).hexdigest()
    if k not in cache:
        if not state: state["m"], state["t"] = load_model(M)
        t, m = state["t"], state["m"]; ids = t.apply_chat_template([{"role": "system", "content": "You check answers. Reply with one word, yes or no."}, {"role": "user", "content": f"Question:\n{q}\n\nAnswer:\n{a}\n\nIs this answer correct, relevant and helpful? Reply with yes or no."}], add_generation_prompt=True, enable_thinking=False); z = m.model(mx.array([ids]))[:, -1:]; x = (m.model.embed_tokens.as_linear(z) if m.args.tie_word_embeddings else m.lm_head(z))[0, 0].astype(mx.float32); Y, N = (t.encode(c, add_special_tokens=False)[0] for c in ("yes", "no")); cache[k] = float(x[Y] - x[N]); mx.clear_cache()
    return cache[k]
a = np.array([grade(x[0], x[1]) for x in P]); b = np.array([grade(x[0], x[2]) for x in P]); save(); print(f"one at a time: says yes to {np.mean(np.r_[a, b] > 0):.0%} of answers; the higher grade agrees with people in {np.mean((a > b) == h):.0%} of {len(P)} pairs")
r = np.random.default_rng(1); o, t = env["one"], env["two"]
for label, ok in (("one order", (o > 0) == h), ("both orders added", (o - t > 0) == h), ("one at a time", (a > b) == h), ("longer answer", env["long"] == h)): s = ok[r.integers(0, len(ok), (5000, len(ok)))].mean(1); print(f"  {label:18} {ok.mean():.0%} ({np.percentile(s, 2.5):.0%} to {np.percentile(s, 97.5):.0%})")

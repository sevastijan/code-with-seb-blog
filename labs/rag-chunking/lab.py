"""Chunks the PostgreSQL docs in different ways and checks what a search returns."""
import hashlib, os, pathlib, re, sys, time
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

ROOT = pathlib.Path(os.environ["LAB_DATA"])
DOCS = {p.stem: p.read_text() for p in sorted((ROOT / "docs").glob("*.md"))}
tok = Tokenizer.from_file(str(ROOT / "model/tokenizer.json")).compile()
session = ort.InferenceSession(str(ROOT / "model/model.onnx"), providers=["CPUExecutionProvider"])
QUERY_PREFIX = "Represent this sentence for searching relevant passages: "
CACHE = ROOT / "cache"; CACHE.mkdir(exist_ok=True)


def questions():
    out = []
    for line in (pathlib.Path(__file__).parent / "questions.tsv").read_text().splitlines():
        doc, question, answer = line.split("\t")
        assert DOCS[doc].count(answer) >= 1, f"answer not in {doc}: {answer}"
        spans = [(doc, m.start(), m.end()) for m in re.finditer(re.escape(answer), DOCS[doc])]
        out.append((question, spans))
    return out


def count(text): return len(tok.encode(text, add_special_tokens=False).ids)


def embed(texts, batch=32):
    """Normalised CLS vectors. The model reads 512 tokens and ignores the rest."""
    key = CACHE / (hashlib.sha1("\0".join(texts).encode()).hexdigest() + ".npy")
    if key.exists(): return np.load(key)
    ids = [[101] + e.ids[:510] + [102] for e in tok.encode_batch(texts, add_special_tokens=False)]
    order = np.argsort([len(i) for i in ids]); out = np.zeros((len(ids), 384), np.float32)
    for s in range(0, len(ids), batch):
        part = order[s:s + batch]; width = max(len(ids[i]) for i in part)
        x = np.zeros((len(part), width), np.int64); m = np.zeros_like(x)
        for r, i in enumerate(part): x[r, :len(ids[i])] = ids[i]; m[r, :len(ids[i])] = 1
        v = session.run(None, {"input_ids": x, "attention_mask": m, "token_type_ids": np.zeros_like(x)})[0][:, 0]
        out[part] = v / np.linalg.norm(v, axis=1, keepdims=True)
    np.save(key, out); return out


def words_of(doc, cache={}):
    """Character range of every word and the running token count before it."""
    if doc not in cache:
        words = [(m.start(), m.end()) for m in re.finditer(r"\w+|[^\w\s]", DOCS[doc])]
        n = [len(e.ids) for e in tok.encode_batch([DOCS[doc][a:b] for a, b in words], add_special_tokens=False)]
        cache[doc] = words, np.concatenate([[0], np.cumsum(n)])
    return cache[doc]


# --- splitters: each yields (doc, start, end) character ranges ---

def fixed(size, overlap=0):
    for doc in DOCS:
        words, at = words_of(doc); first = 0
        while True:
            last = max(np.searchsorted(at, at[first] + size, "right") - 1, first + 1)
            yield doc, words[first][0], words[last - 1][1]
            if last >= len(words): break
            first = max(np.searchsorted(at, at[last] - overlap, "left"), first + 1)


def pack(doc, pieces, size):
    """Joins neighbouring pieces while they fit in `size` tokens."""
    start = end = None; used = 0
    for a, b in pieces:
        n = count(DOCS[doc][a:b])
        if start is not None and used + n > size: yield doc, start, end; start = None
        if start is None: start, used = a, 0
        end = b; used += n
    if start is not None: yield doc, start, end


def cut(doc, a, b, size, seps=("\n\n", "\n", r"(?<=[.!?]) ", " ")):
    """Splits a range on the first separator, going to finer ones only where a piece is too long."""
    if count(DOCS[doc][a:b]) <= size or not seps: return [(a, b)]
    out, pos = [], a
    for m in re.finditer(seps[0], DOCS[doc][a:b]):
        if a + m.end() > pos: out.append((pos, a + m.end())); pos = a + m.end()
    if pos < b: out.append((pos, b))
    return [p for x, y in out for p in cut(doc, x, y, size, seps[1:])]


def recursive(size):
    for doc in DOCS: yield from pack(doc, cut(doc, 0, len(DOCS[doc]), size), size)


def sections(doc):
    """(start, end, heading path) of every section, headings inside code blocks ignored."""
    text, path, marks, code = DOCS[doc], [], [], False
    pos = 0
    for line in text.splitlines(keepends=True):
        if line.startswith("```"): code = not code
        m = None if code else re.match(r"(#+) (.*)", line)
        if m:
            path = [h for h in path if h[0] < len(m[1])] + [(len(m[1]), m[2].strip())]
            marks.append((pos, " > ".join(h[1] for h in path)))
        pos += len(line)
    return [(a, b, p) for (a, p), b in zip(marks, [m[0] for m in marks[1:]] + [len(text)])]


def by_section(size):
    for doc in DOCS:
        for a, b, _ in sections(doc): yield from pack(doc, cut(doc, a, b, size), size)


def sentences(doc):
    return [(m.start(), m.end()) for m in re.finditer(r"(?s).+?(?:\n\n|(?<=[.!?]) |\Z)", DOCS[doc])]


def semantic(size, percentile):
    """Starts a new chunk where neighbouring sentences differ most."""
    for doc in DOCS:
        s = sentences(doc); v = embed([DOCS[doc][a:b] for a, b in s])
        gap = 1 - (v[:-1] * v[1:]).sum(1); limit = np.percentile(gap, percentile); group = [s[0]]
        for piece, g in zip(s[1:], gap):
            if g > limit: yield from pack(doc, [p for x, y in group for p in cut(doc, x, y, size)], size); group = []
            group.append(piece)
        yield from pack(doc, [p for x, y in group for p in cut(doc, x, y, size)], size)


# --- search and scoring ---

def heading_of(chunks):
    table = {d: sections(d) for d in DOCS}
    return [next((p for a, b, p in reversed(table[d]) if a <= s), "") for d, s, _ in chunks]


def bm25(texts, queries, k1=1.2, b=0.75):
    words = [re.findall(r"\w+", t.lower()) for t in texts]; vocab = {}
    for w in words:
        for t in set(w): vocab[t] = vocab.get(t, 0) + 1
    length = np.array([len(w) for w in words]); norm = k1 * (1 - b + b * length / length.mean()); n = len(texts)
    post = {}
    for i, w in enumerate(words):
        for t in w: post.setdefault(t, {}); post[t][i] = post[t].get(i, 0) + 1
    out = np.zeros((len(queries), n))
    for q, text in enumerate(queries):
        for t in set(re.findall(r"\w+", text.lower())):
            if t in post:
                i = np.array(list(post[t])); f = np.array(list(post[t].values()))
                out[q, i] += np.log(1 + (n - vocab[t] + .5) / (vocab[t] + .5)) * f * (k1 + 1) / (f + norm[i])
    return out


def covered(spans, ranges):
    """True when one answer span lies completely inside the returned text."""
    for doc, a, b in spans:
        pos = a
        for x, y in sorted((s, e) for d, s, e in ranges if d == doc):
            if x <= pos < y: pos = y
        if pos >= b: return True
    return False


def evaluate(chunks, scores, budgets=(1000, 2000, 4000), widen=None):
    """Hit rate for the top 5 chunks and for a fixed number of context tokens."""
    qs = QUESTIONS; size = [count(DOCS[d][a:b]) for d, a, b in (widen or chunks)]
    top5, by_budget = [], {b: [] for b in budgets}
    for q, (_, spans) in enumerate(qs):
        order = np.argsort(-scores[q], kind="stable")[:400]
        if widen:
            seen, uniq = set(), []
            for i in order:
                if widen[i] not in seen: seen.add(widen[i]); uniq.append(i)
            order = uniq
        unit = widen or chunks
        top5.append(covered(spans, [unit[i] for i in order[:5]]))
        for budget in budgets:
            used, got = 0, []
            for i in order:
                if used + size[i] > budget: break
                used += size[i]; got.append(unit[i])
            by_budget[budget].append(covered(spans, got))
    return np.array(top5), {b: np.array(v) for b, v in by_budget.items()}


QUESTIONS = questions()
QV = embed([QUERY_PREFIX + q for q, _ in QUESTIONS])


def run(name, chunks, prefix=False, widen=None, keyword=False):
    chunks = list(chunks); texts = [DOCS[d][a:b] for d, a, b in chunks]
    if prefix: texts = [f"{h}\n\n{t}" for h, t in zip(heading_of(chunks), texts)]
    n = np.array([count(t) for t in texts]); t0 = time.time()
    scores = bm25(texts, [q for q, _ in QUESTIONS]) if keyword else QV @ embed(texts).T
    top5, budget = evaluate(chunks, scores, widen=widen)
    print(f"{name:34} chunks={len(chunks):5} median={int(np.median(n)):4} tokens={n.sum():7} over512={np.mean(n > 510):4.0%} "
          f"hit@5={top5.mean():.2f}  " + "  ".join(f"hit@{b}tok={v.mean():.2f}" for b, v in budget.items()) + f"  {time.time()-t0:.0f}s", flush=True)
    return top5, budget

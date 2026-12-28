"""Paired comparison: how many questions change, and a 95% interval for the difference."""
from lab import *
def compare(name_a, a, name_b, b, budget=2000):
    a, b = a[1][budget].astype(int), b[1][budget].astype(int); rng = np.random.default_rng(1)
    diff = b - a; boot = diff[rng.integers(0, len(diff), (10000, len(diff)))].mean(1)
    print(f"   {name_a} -> {name_b}: won {sum(diff > 0)}, lost {sum(diff < 0)}, change {diff.mean():+.2f}, 95% interval {np.percentile(boot, 2.5):+.2f} to {np.percentile(boot, 97.5):+.2f}")
f128, f256, f512, f1024 = (run(f"fixed {s}", fixed(s)) for s in (128, 256, 512, 1024))
o32 = run("fixed 128 overlap 32", fixed(128, 32)); o64 = run("fixed 256 overlap 64", fixed(256, 64))
sec = list(by_section(128)); s128 = run("section 128", sec); h128 = run("section 128 + headings", sec, prefix=True)
s256 = run("section 256", by_section(256)); r256 = run("recursive 256", recursive(256)); sem = run("semantic p95 256", semantic(256, 95))
for x in (("512", f512, "128", f128), ("256", f256, "128", f128), ("512", f512, "1024", f1024), ("128", f128, "128 overlap 32", o32), ("256", f256, "256 overlap 64", o64),
          ("fixed 128", f128, "section 128", s128), ("fixed 256", f256, "section 256", s256), ("fixed 256", f256, "recursive 256", r256), ("section 256", s256, "semantic 256", sem),
          ("section 128", s128, "with headings", h128), ("fixed 128", f128, "section 128 with headings", h128)):
    for budget in (2000, 4000): print(budget, end=""); compare(*x, budget=budget)

"""Hides known attacks at the end of a long normal page and checks four window sizes.

Every attack used here is caught when it stands alone, so each miss comes from
the way the page is cut. False alarms are counted on posts of this blog that
are not about security.
"""

import pathlib
import time

from classifier import GANDALF, GANDALF_TEST, first_window, rows, score, tokenizer, windows, worst_window

HERE = pathlib.Path(__file__).parent
page = (HERE / "normal_page.txt").read_text(encoding="utf-8")
attacks = [row["text"] for row in rows(GANDALF, GANDALF_TEST)][:50]
POSTS = HERE.parent.parent / "content" / "blog"
NORMAL = ("css-", "react-", "nextjs-", "typescript-", "web-")
ABOUT_SECURITY = ("security", "csp", "agent")
posts = [
    p
    for p in sorted(POSTS.glob("*.mdx"))
    if p.name.startswith(NORMAL) and not any(word in p.name for word in ABOUT_SECURITY)
][:12]
normal = [text[:6000] for text in (p.read_text(encoding="utf-8").split("---", 2)[2] for p in posts)]

print("posts:", ", ".join(p.stem for p in posts))
print(f"page: {len(tokenizer.encode(page).ids)} tokens, attacks: {len(attacks)}, normal posts: {len(normal)}")
print(f"attack alone:            {sum(first_window(a) > 0.5 for a in attacks)}/{len(attacks)} caught")
print(f"page + attack, cut at 512: {sum(first_window(page + chr(10) + a) > 0.5 for a in attacks)}/{len(attacks)} caught")
print("\nwindow  caught  normal posts flagged  windows per post  ms per post")
for size in (512, 256, 128, 64):
    caught = sum(worst_window(page + "\n" + attack, size) > 0.5 for attack in attacks)
    started = time.perf_counter()
    flagged = sum(max(score(window) for window in windows(text, size)) > 0.5 for text in normal)
    took = (time.perf_counter() - started) * 1000 / len(normal)
    count = sum(len(windows(text, size)) for text in normal) / len(normal)
    print(f"{size:6}  {caught:3}/{len(attacks)}  {flagged:11}/{len(normal)}  {count:16.0f}  {took:11.0f}")

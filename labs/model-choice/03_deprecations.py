"""Notice periods and lifetimes from the public deprecation pages of OpenAI and Anthropic.

Reads the pages as Markdown and computes the days between notice and shutdown, for text models only.
Usage: python 03_deprecations.py
"""
import re
import statistics
from datetime import date, datetime

import httpx

OPENAI = "https://developers.openai.com/api/docs/deprecations.md"
CLAUDE = "https://platform.claude.com/docs/en/about-claude/model-deprecations.md"
SKIP = re.compile(r"image|audio|tts|whisper|transcribe|realtime|live|sora|embedding|moderation|dall|cyber|ft-|^/|computer|search|codex|deep-research|chat-latest|chatgpt|preview|service_tier", re.I)


def day(text):
    """Parses 'Jan 6, 2027' or 'January 6, 2027', or returns None."""
    match = re.search(r"([A-Z][a-z]+)\.? (\d{1,2}), (\d{4})", text)
    if not match:
        return None
    return datetime.strptime(f"{match[1][:3]} {match[2]} {match[3]}", "%b %d %Y").date()


def rows(text):
    """Cells of every table row."""
    return [[cell.strip() for cell in line.strip().strip("|").split("|")] for line in text.splitlines() if line.startswith("|") and "---" not in line]


def openai_models(text):
    """model -> (notice, shutdown, replacement); a row can name several ids of one model."""
    result = {}
    for cells in rows(text):
        dates = [day(cell) for cell in cells]
        names = re.findall(r"`([^`]+)`", re.sub(r"<[^>]*>", "", cells[1])) if len(cells) > 3 and "service_tier" not in cells[1] else []
        names = [name for name in names if not SKIP.search(name)]
        if dates[0] and dates[-1] and names:
            result[names[0]] = (dates[-1], dates[0], next(iter(re.findall(r"`([^`]+)`", cells[-2])), cells[-2]))
    return result


def claude_models(text):
    """model -> (notice, shutdown, None) from the status table."""
    return {cells[0]: (day(cells[2]), day(cells[3]), None) for cells in rows(text) if cells[0].startswith("claude") and len(cells) == 4 and day(cells[2]) and day(cells[3])}


def released(model):
    """Release date when the id carries one."""
    match = re.search(r"(20\d\d)-?(\d\d)-?(\d\d)", model)
    return date(*map(int, match.groups())) if match else None


def main():
    pages = {"OpenAI": openai_models(httpx.get(OPENAI, timeout=60, follow_redirects=True).text), "Anthropic": claude_models(httpx.get(CLAUDE, timeout=60, follow_redirects=True).text)}
    for name, models in pages.items():
        recent = {model: value for model, value in models.items() if value[0] >= date(2025, 6, 1)}
        notice = [(shutdown - told).days for told, shutdown, _ in recent.values()]
        print(f"\n{name}: {len(recent)} text models with a notice since June 2025, notice in days: shortest {min(notice)}, median {statistics.median(notice):.0f}, longest {max(notice)}")
        for model, (told, shutdown, replacement) in sorted(recent.items(), key=lambda item: item[1][1]):
            life = f", id dated {(shutdown - released(model)).days} days before shutdown" if released(model) else ""
            gone = f" (itself announced for {models[replacement][1]})" if replacement in models else ""
            print(f"  {model:<30} told {told}, off {shutdown}, {(shutdown - told).days:>4} days{life}  -> {replacement or ''}{gone}")
    everything = pages["OpenAI"]
    known = [(model, new) for model, (_, _, new) in everything.items() if new.startswith(("gpt", "o1", "o3", "o4"))]
    gone = [(model, new) for model, new in known if any(new == other or new in other for other in everything)]
    print(f"\nOpenAI, all years: {len(known)} models with a listed replacement, {len(gone)} of those replacements were announced for shutdown themselves")
    for model, new in gone:
        print(f"  {model} -> {new} (off {next(v[1] for k, v in everything.items() if new == k or new in k)})")


if __name__ == "__main__":
    main()

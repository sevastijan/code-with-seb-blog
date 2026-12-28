"""The splitter from the articles, without dependencies."""
import re

FENCE = "`" * 3


def sections(text):
    """Yields (heading path, body) for every section, ignoring # inside code blocks."""
    path, body, in_code = [], [], False
    for line in text.splitlines(keepends=True):
        if line.startswith(FENCE):
            in_code = not in_code
        heading = None if in_code else re.match(r"(#+) (.*)", line)
        if heading:
            if "".join(body).strip():
                yield [title for _, title in path], "".join(body)
            level = len(heading[1])
            path = [h for h in path if h[0] < level] + [(level, heading[2].strip())]
            body = []
        body.append(line)
    if "".join(body).strip():
        yield [title for _, title in path], "".join(body)


def split(text, size, count, separators=("\n\n", "\n", " ")):
    """Cuts text into pieces of at most `size` tokens, using fine cuts only where needed."""
    if count(text) <= size or not separators:
        return [text]
    chunks, current = [], ""
    for part in re.split(f"(?<={re.escape(separators[0])})", text):
        if count(current + part) <= size:
            current += part
            continue
        if current:
            chunks.append(current)
        *full, current = split(part, size, count, separators[1:])
        chunks += full
    return chunks + [current] if current else chunks


def split_markdown(text, size, count):
    """Yields (text to embed, text to show) for one markdown document."""
    for path, body in sections(text):
        for chunk in split(body, size, count):
            yield " > ".join(path) + "\n\n" + chunk, chunk

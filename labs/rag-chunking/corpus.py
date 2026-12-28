"""Turns PostgreSQL's DocBook source into one markdown file per chapter."""
import pathlib, re, sys
import xml.etree.ElementTree as ET

CHAPTERS = "ddl dml queries indices mvcc perform parallel maintenance backup high-availability monitoring config client-auth user-manag wal logical-replication textsearch runtime charset".split()
HEADINGS = {"chapter": 1, "sect1": 2, "sect2": 3, "sect3": 4, "sect4": 5}
SKIP = {"indexterm", "title", "titleabbrev", "remark", "footnote"}


def inline(node):
    """Text of a node on one line, without index terms."""
    out = [node.text or ""]
    for child in node:
        if child.tag == "xref": out.append(child.get("linkend", ""))
        elif child.tag not in SKIP | {"programlisting", "screen", "synopsis"}: out.append(inline(child))
        out.append(child.tail or "")
    return " ".join("".join(out).split())


def blocks(node, depth=1):
    """Yields the markdown blocks of a chapter in reading order."""
    if node.tag in HEADINGS:
        depth = HEADINGS[node.tag]
        yield "#" * depth + " " + inline(node.find("title"))
    if node.tag in ("para", "simpara"):
        text = inline(node)
        if text: yield text
        for child in node:
            if child.tag in ("programlisting", "screen", "synopsis"): yield from blocks(child, depth)
        return
    if node.tag in ("programlisting", "screen", "synopsis"):
        yield "```\n" + "".join(node.itertext()).strip("\n") + "\n```"
        return
    if node.tag in ("table", "informaltable"):
        title = node.find("title")
        if title is not None: yield "Table: " + inline(title)
        rows = ["| " + " | ".join(inline(e) for e in row.findall("entry")) + " |" for row in node.iter("row")]
        yield "\n".join(rows)
        return
    if node.tag == "varlistentry":
        yield "**" + ", ".join(inline(t) for t in node.findall("term")) + "**"
        yield from blocks(node.find("listitem"), depth)
        return
    for child in node:
        if child.tag not in SKIP: yield from blocks(child, depth)


def main(source, target):
    target = pathlib.Path(target); target.mkdir(exist_ok=True)
    for name in CHAPTERS:
        raw = (pathlib.Path(source) / f"{name}.sgml").read_text()
        raw = re.sub(r"&(?!lt;|gt;|amp;|quot;|apos;|#)([\w.-]+);", lambda m: {"mdash": "-", "nbsp": " ", "majorversion": "18"}.get(m[1], ""), raw)
        root = ET.fromstring(f"<root>{raw}</root>")
        for chapter in root.iter("chapter"):
            text = "\n\n".join(blocks(chapter)) + "\n"
            (target / f"{name}.md").write_text(text)
            print(f"{name:20} {len(text):8} chars")


if __name__ == "__main__": main(*sys.argv[1:3])

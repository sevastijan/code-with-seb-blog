"""Masking for text that goes to a model, and the way back."""
import re

PATTERNS = {
    "EMAIL": re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]*\w"),
    "IBAN": re.compile(r"\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b"),
    "CARD": re.compile(r"\b(?:\d[ -]?){12,18}\d\b"),
    "PHONE": re.compile(r"(?:\+\d{1,3}[ -]?)(?:\d[ -]?){7,11}\d\b|\(\d{3}\) ?\d{3}-\d{4}"),
}


def luhn(number: str) -> bool:
    """Tell a card number from another long number."""
    digits = [int(d) for d in re.sub(r"\D", "", number)][::-1]
    return sum(d if i % 2 == 0 else sum(divmod(d * 2, 10)) for i, d in enumerate(digits)) % 10 == 0


def regex_spans(text: str) -> list[tuple[int, int, str]]:
    """Find values with a fixed shape."""
    return [
        (m.start(), m.end(), kind)
        for kind, pattern in PATTERNS.items()
        for m in pattern.finditer(text)
        if kind != "CARD" or luhn(m.group())
    ]


def known_spans(text: str, record: dict[str, str]) -> list[tuple[int, int, str]]:
    """Find values the app already knows about this customer, in any letter case."""
    return [
        (m.start(), m.end(), kind)
        for kind, value in record.items()
        for m in re.finditer(rf"(?<!\w){re.escape(value)}(?!\w)", text, re.IGNORECASE)
    ]


def merge(spans: list[tuple[int, int, str]]) -> list[tuple[int, int, str]]:
    """Join spans that overlap. The longer one gives the name."""
    result: list[tuple[int, int, str]] = []
    for start, end, kind in sorted(spans, key=lambda s: (s[0], -s[1])):
        if result and start < result[-1][1]:
            first = result[-1]
            result[-1] = (first[0], max(first[1], end), first[2])
        else:
            result.append((start, end, kind))
    return result


class Vault:
    """Keeps the pairs of placeholder and value for one conversation. It never leaves the app."""

    def __init__(self) -> None:
        self.values: dict[str, str] = {}

    def mask(self, text: str, spans: list[tuple[int, int, str]]) -> str:
        """Replace each span. The same value always gets the same placeholder."""
        out, position = [], 0
        for start, end, kind in merge(spans):
            out += [text[position:start], self._placeholder(text[start:end], kind)]
            position = end
        return "".join(out) + text[position:]

    def _placeholder(self, value: str, kind: str) -> str:
        for name, known in self.values.items():
            if known.lower() == value.lower():
                return name
        number = 1 + sum(name.startswith(f"[{kind}_") for name in self.values)
        self.values[f"[{kind}_{number}]"] = value
        return f"[{kind}_{number}]"

    def restore(self, text: str) -> str:
        """Put the values back into the answer."""
        return re.sub(r"\[[A-Z_]+_\d+\]", lambda m: self.values.get(m.group(), m.group()), text)

    def restore_stream(self, chunks):
        """Like restore, for an answer that arrives in pieces. Holds back a placeholder that is not complete."""
        rest = ""
        for chunk in chunks:
            rest += chunk
            cut = rest.rfind("[")
            if cut == -1 or "]" in rest[cut:] or len(rest) - cut > 40:
                cut = len(rest)
            yield self.restore(rest[:cut])
            rest = rest[cut:]
        yield self.restore(rest)

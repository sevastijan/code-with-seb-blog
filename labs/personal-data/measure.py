"""Count what each way of masking misses, and what it hides without need."""
import sys

from presidio_analyzer import AnalyzerEngine

from cases import CASES
from mask import Vault, known_spans, regex_spans

RECORD = {
    "NAME": "Anna Kowalska",
    "EMAIL": "anna.kowalska@example.com",
    "LOGIN": "akowalska88",
    "BIRTH_DATE": "1988-04-12",
    "NATIONAL_ID": "88041200008",
    "STREET": "Przykladowa 7/12",
}
analyzer = AnalyzerEngine()


def presidio_spans(text: str) -> list[tuple[int, int, str]]:
    """Run Presidio with its default settings for English."""
    return [(r.start, r.end, r.entity_type) for r in analyzer.analyze(text=text, language="en")]


METHODS = {
    "patterns": regex_spans,
    "Presidio": presidio_spans,
    "Presidio + patterns": lambda t: presidio_spans(t) + regex_spans(t),
    "patterns + known values": lambda t: regex_spans(t) + known_spans(t, RECORD),
    "all three": lambda t: presidio_spans(t) + regex_spans(t) + known_spans(t, RECORD),
}

to_hide = sum(len(hide) for _, hide, _ in CASES)
to_keep = sum(len(keep) for _, _, keep in CASES)
print(f"{len(CASES)} messages, {to_hide} values to hide, {to_keep} to keep\n")
for name, find in METHODS.items():
    missed, partly, lost = [], [], []
    for text, hide, keep in CASES:
        spans = find(text)
        masked = Vault().mask(text, spans)
        covered = {i for start, end, _ in spans for i in range(start, end)}
        for value in hide:
            start = text.index(value)
            left = [i for i in range(start, start + len(value)) if i not in covered and text[i].isalnum()]
            if len(left) == sum(c.isalnum() for c in value):
                missed.append(value)
            elif left:
                partly.append(value)
        lost += [value for value in keep if value not in masked]
        if "-v" in sys.argv and name == "all three":
            print(masked)
    print(f"{name}: hidden {to_hide - len(missed) - len(partly)}, partly {len(partly)}, missed {len(missed)}, hidden without need {len(lost)}")
    print("   missed:", missed)
    print("   partly:", partly)
    print("   without need:", lost, "\n")

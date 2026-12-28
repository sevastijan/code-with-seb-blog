"""Cut a correct answer at every character and let a repair library fix it. Runs offline.

Usage: python 03_truncated.py            (needs json-repair, jsonschema)
       node 03_truncated.mjs             (the same for the npm package jsonrepair)
"""
import json

import json_repair
import jsonschema

ORDER = {
    "customer": "Ola Nowak",
    "express": True,
    "total": 1249.5,
    "note": "Leave it with the neighbour, not at the door",
    "items": [{"name": "desk lamp", "qty": 12}, {"name": "whiteboard", "qty": 3}, {"name": "cable box", "qty": 24}, {"name": "notebook", "qty": 150}],
}
STRING, NUMBER = {"type": "string"}, {"type": "number"}
ITEM = {"type": "object", "required": ["name", "qty"], "additionalProperties": False, "properties": {"name": STRING, "qty": NUMBER}}
PROPERTIES = {"customer": STRING, "express": {"type": "boolean"}, "total": NUMBER, "note": STRING, "items": {"type": "array", "items": ITEM, "minItems": 1}, "item_count": {"type": "integer"}}


def variants():
    """The same order with the list last, with the list first, and with a count at the end."""
    listing = ORDER["items"]
    rest = {key: value for key, value in ORDER.items() if key != "items"}
    yield "list is the last field", {**rest, "items": listing}
    yield "list first, total last", {"items": listing, "customer": rest["customer"], "express": True, "note": rest["note"], "total": rest["total"]}
    yield "list, then item_count last", {**rest, "items": listing, "item_count": len(listing)}


def main():
    print(f"{'layout':<30}{'cuts':>6}{'strict parser':>15}{'repaired':>10}{'fits schema':>13}{'and is wrong':>14}")
    for name, value in variants():
        text = json.dumps(value)
        check = jsonschema.Draft202012Validator({"type": "object", "additionalProperties": False, "required": list(value), "properties": {k: PROPERTIES[k] for k in value}})
        strict = repaired = fits = wrong = counted = 0
        examples = {}
        for cut in range(1, len(text)):
            part = text[:cut]
            try:
                json.loads(part)
                strict += 1
            except json.JSONDecodeError:
                pass
            data = json_repair.loads(part)
            repaired += isinstance(data, dict)
            if isinstance(data, dict) and check.is_valid(data):
                fits += 1
                if data != value:
                    wrong += 1
                    counted += data.get("item_count", len(data["items"])) == len(data["items"])
                    examples[part[-14:]] = f"{len(data['items'])} items, last {data['items'][-1]}, total {data['total']}"
        print(f"{name:<30}{len(text) - 1:>6}{strict:>15}{repaired:>10}{fits:>13}{wrong:>14}")
        for part, result in list(examples.items())[-4:]:
            print(f"      ...{part!r} became {result}")
    print("\nOther damage, json_repair")
    cases = {
        "code fence": '```json\n{"qty": 3}\n```', "trailing comma": '{"qty": 3,}', "single quotes": "{'qty': 3}",
        "comment": '{"qty": 3 // three\n}', "Python literals": '{"ok": True, "x": None}', "text around it": 'Sure! {"qty": 3} Let me know.',
        "inner quotes": '{"size": "a 24" monitor"}', "comma as decimal": '{"total": 1249,50}', "two objects": '{"qty": 3}\n{"qty": 5}', "missing value": '{"qty": , "name": "lamp"}',
        "no JSON at all": "I cannot help with that.",
    }
    for name, text in cases.items():
        print(f"  {name:<18}{json.dumps(json_repair.loads(text))}")


if __name__ == "__main__":
    main()

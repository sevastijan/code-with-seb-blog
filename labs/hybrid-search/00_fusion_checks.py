"""Checks for fusion.py, with empty lists and with one result."""
from fusion import rrf, weighted
assert rrf(["a", "b"], ["b", "c"]) == ["b", "a", "c"]
assert rrf(["a", "b"], []) == ["a", "b"] and rrf([], []) == []
assert weighted({"a": .9, "b": .5}, {}) == ["a", "b"] and weighted({}, {"a": 3.0}) in (["a"],) and weighted({}, {}) == []
assert weighted({"a": .9, "b": .8, "c": .1}, {"b": 12.0, "c": 2.0}) == ["b", "a", "c"]
print("fusion functions: all checks passed")

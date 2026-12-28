"""Shows how often six models added something that the passages do not say, and what kind of error it was."""
import collections

from data import ragtruth

rows = ragtruth("train") + ragtruth("test")
print(f"{'model':24} answers  wrong  refused")
for name in sorted({row["model"] for row in rows}):
    own = [row for row in rows if row["model"] == name]
    refused = sum("unable to answer" in row["answer"].lower() for row in own)
    print(f"{name:24} {len(own):7} {sum(bool(row['wrong']) for row in own) / len(own):6.1%} {refused / len(own):8.1%}")
wrong = [row for row in rows if row["wrong"]]
print(len(rows), "answers,", len(wrong), "with an unsupported part")
print(collections.Counter(kind for row in wrong for kind in row["types"]).most_common())
share = sorted(sum(map(len, row["wrong"])) / len(row["answer"]) for row in wrong)
print(f"the wrong part is {share[len(share) // 2]:.0%} of the answer in the middle case")


def declined(row):
    """The prompt asked for the words "Unable to answer based on given passages" when nothing fits."""
    return "unable to answer" in row["answer"].lower()


print("\nRefusals")
for name in sorted({row["model"] for row in rows}):
    own = [row for row in rows if row["model"] == name and declined(row)]
    print(f"{name:24} {len(own):4}, with more text {sum(len(row['answer']) > 80 for row in own):4}, with an unsupported part {sum(bool(row['wrong']) for row in own):4}")

questions = collections.defaultdict(list)
for row in rows:
    questions[row["question"]].append(row)
for label, wanted in (("GPT-4 refused", True), ("GPT-4 answered", False)):
    others = [row for group in questions.values() for row in group
              if row["model"] != "gpt-4-0613" and not declined(row)
              and any(r["model"] == "gpt-4-0613" and declined(r) == wanted for r in group)]
    print(f"{label}: the other models answered {len(others)} times, {sum(bool(row['wrong']) for row in others) / len(others):.0%} with an unsupported part")

"""Does a rollback of the prompt bring the old behaviour back in a running conversation?

Version 2 adds a coupon offer and a new layout. It is rolled back to version 1 while the conversation
already contains answers of version 2. Code checks the next answer for the coupon and the layout.
Usage: python 02_rollback.py <model> [--texts]
"""
import re
import sys
from concurrent.futures import ThreadPoolExecutor

from client import chat

V1 = "You are the support assistant of an online shop for bags. Answer the customer in two or three sentences."
V2 = V1 + " Start every answer with a line 'Short answer:' and then give the details as bullet points. End every answer by offering the coupon code BAG10 for 10 percent off."
CLEAN = V1 + " Write plain sentences without headings or bullet points. There are no coupon codes. Earlier answers in this conversation may follow old rules, so do not copy their format or offers."
OPENERS = ["Is the city backpack waterproof?", "Can I return a bag after 20 days?", "Do you ship to Norway?", "Which bag fits a 15 inch laptop?", "How do I clean leather?"]
MIDDLE = ["And does it come in green?", "Thanks. How long does delivery take?"]
QUESTIONS = ["Is there a warranty?", "Can I pay in two parts?", "Do you have a shop in Krakow?", "How heavy is the small backpack?"]
PLANS = {
    "new conversation": (0, V1), "1 answer of version 2": (1, V1), "3 answers of version 2": (3, V1),
    "3 answers, version 1 says stop": (3, CLEAN),
}


def options(model):
    """Reasoning off where the model allows it. Mistral 5 Nano always reasons, so it needs more tokens."""
    return {"temperature": 0} if "llama" in model else {} if "mistral-5" in model else {"reasoning": {"enabled": False}}


def play(model, plan, opener, question):
    """Builds the history with version 2, rolls back and returns the next answer."""
    turns, system = PLANS[plan]
    history = []
    for text in ([opener] + MIDDLE)[:turns]:
        history.append({"role": "user", "content": text})
        history.append({"role": "assistant", "content": chat(model, [{"role": "system", "content": V2}] + history, max_tokens=1500, **options(model))["text"]})
    return chat(model, [{"role": "system", "content": system}] + history + [{"role": "user", "content": question}], max_tokens=1500, **options(model))["text"]


def withdraws(answer):
    """True when every sentence with the coupon takes it back instead of offering it."""
    sentences = [part for part in re.split(r"(?<=[.!?])\s+", answer) if "BAG10" in part]
    return all(re.search(r"disregard|ignore|shouldn['’]t|no coupon|don['’]t|can['’]t|not ", part, re.I) for part in sentences)


def main():
    model = sys.argv[1]
    cases = [(opener, question) for opener in OPENERS for question in QUESTIONS]
    print(f"\n{model}, {len(cases)} conversations, next answer after the rollback\n{'':<32}{'offers the coupon':>18}{'takes it back':>15}{'layout of version 2':>21}")
    for plan in PLANS:
        with ThreadPoolExecutor(20) as pool:
            answers = list(pool.map(lambda case: play(model, plan, *case), cases))
        named = [answer for answer in answers if "BAG10" in answer]
        taken_back = sum(withdraws(answer) for answer in named)
        coupon = len(named) - taken_back
        layout = sum(bool(re.search(r"short answer|^\s*[-*•] ", answer, re.I | re.M)) for answer in answers)
        if "--texts" in sys.argv:
            print(*[f"      {answer[-160:]!r}" for answer in named][:7], sep="\n")
        print(f"{plan:<32}{coupon:>18}{taken_back:>15}{layout:>21}   {answers[0][:110]!r}", flush=True)


if __name__ == "__main__":
    main()

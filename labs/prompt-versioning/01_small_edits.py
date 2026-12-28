"""How many answers change after an edit that looks harmless.

One labelling prompt, seven small edits and a plain repeat as the noise level. 48 customer messages
with a label that follows from the rules in the prompt.
Usage: python 01_small_edits.py <model>
"""
import re
import sys
from concurrent.futures import ThreadPoolExecutor

from client import chat

BASE = """You sort messages of an online shop.

Labels:
- billing: payments, invoices and charges
- delivery: parcels on their way to the customer
- returns: sending an item back, and money for a returned item
- product: questions about an item before or after buying
- account: login, password and personal data
- other: everything else

Rules:
- If a message fits two labels, choose the one that the customer wants solved first.
- A damaged item belongs to returns.
- A changed address belongs to account, unless an order is already on its way.

Answer with the label only."""

EDITS = {
    "same prompt again": BASE,
    "line break at the end": BASE + "\n",
    "'please' added": BASE.replace("Answer with", "Please answer with"),
    "bullets - to *": BASE.replace("\n- ", "\n* "),
    "two labels swapped": BASE.replace("- billing: payments, invoices and charges\n- delivery: parcels on their way to the customer", "- delivery: parcels on their way to the customer\n- billing: payments, invoices and charges"),
    "'you are an expert'": BASE.replace("You sort messages", "You are an expert support agent. You sort messages"),
    "one rule reworded": BASE.replace("choose the one that the customer wants solved first", "choose the main topic"),
    "one rule removed": BASE.replace("- A damaged item belongs to returns.\n", ""),
}
CASES = [
    ("My card was charged twice for one order.", "billing"), ("I need an invoice with our company name.", "billing"), ("Why did I pay 4 EUR more than the price in the shop?", "billing"), ("The payment page shows an error and I cannot pay.", "billing"),
    ("Can I pay by bank transfer?", "billing"), ("You charged me for delivery, but the page said it was free.", "billing"), ("I paid yesterday, and the order still says unpaid.", "billing"), ("Please send me the receipt for November.", "billing"),
    ("The parcel has not moved for five days.", "delivery"), ("The courier left the box with a neighbour I do not know.", "delivery"), ("My order is already on its way, but the address is wrong.", "delivery"), ("Can the driver call me before he comes?", "delivery"),
    ("Tracking says delivered, but there is nothing here.", "delivery"), ("When will order 70112 arrive?", "delivery"), ("I moved last week and the parcel is on the way to my old flat.", "delivery"), ("The pickup point was closed when I came for my parcel.", "delivery"),
    ("The mug arrived in three pieces.", "returns"), ("I sent the shoes back two weeks ago. Where is my money?", "returns"), ("The jacket is too small, how do I send it back?", "returns"), ("The lamp was scratched when I opened the box.", "returns"),
    ("The refund for the returned chair is 10 EUR too low.", "returns"), ("The box was wet and the book inside is ruined.", "returns"), ("I changed my mind and want to give the bag back.", "returns"), ("The kettle came with a broken handle.", "returns"),
    ("Is the blue backpack waterproof?", "product"), ("Which size should I take if I am 182 cm tall?", "product"), ("How do I wash the wool sweater?", "product"), ("Does the lamp work with a dimmer?", "product"),
    ("When will the green jacket be back in stock?", "product"), ("Is the table made of real wood?", "product"), ("How do I set the timer on the kettle I bought last year?", "product"), ("Do the headphones work with a PlayStation?", "product"),
    ("I forgot my password.", "account"), ("I have a new address, please change it for future orders.", "account"), ("Please delete all data you have about me.", "account"), ("I cannot log in, although the password is right.", "account"),
    ("How do I change my e-mail address?", "account"), ("Someone else seems to use my login.", "account"), ("I married and need to change my surname in your system.", "account"), ("The code for signing in never arrives.", "account"),
    ("Do you have a shop in Gdansk?", "other"), ("Are you looking for people to work in the warehouse?", "other"), ("I write a blog about bags and would like to work with you.", "other"), ("Your Christmas window was beautiful!", "other"),
    ("Do you donate old stock to schools?", "other"), ("Who owns your company?", "other"), ("Is your shop open on 6 January?", "other"), ("Your newsletter has a typing mistake.", "other"),
]
LABELS = ("billing", "delivery", "returns", "product", "account", "other")


def ask(model, system, text, repeat):
    """Returns the label in lower case, or the raw answer when it is not a label."""
    options = {"temperature": 0} if "llama" in model else {} if "mistral-5" in model else {"reasoning": {"enabled": False}}
    reply = chat(model, [{"role": "system", "content": system}, {"role": "user", "content": text}], repeat=repeat, max_tokens=1500, **options)["text"]
    word = re.sub(r"[^a-z]", "", reply.lower())
    return word if word in LABELS else reply


def main():
    model = sys.argv[1]
    with ThreadPoolExecutor(24) as pool:
        run = lambda system, repeat: list(pool.map(lambda case: ask(model, system, case[0], repeat), CASES))
        base = run(BASE, 0)
        print(f"\n{model}, {len(CASES)} messages, right with the first version: {sum(a == c[1] for a, c in zip(base, CASES))}")
        for name, system in EDITS.items():
            assert name == "same prompt again" or system != BASE, name
            answers = run(system, 1 if system == BASE else 0)
            changed = [(c[0], a, b) for a, b, c in zip(base, answers, CASES) if a != b]
            print(f"{name:<24} changed {len(changed):>2}, right {sum(a == c[1] for a, c in zip(answers, CASES)):>2}   {changed[:2]}")


if __name__ == "__main__":
    main()

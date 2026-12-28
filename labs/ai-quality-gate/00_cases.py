"""Builds the test set: 20 real customer questions for each of 10 topics.

Source: BANKING77 by PolyAI (CC BY 4.0), test split.
"""
import csv
import io
import json
import random
import urllib.request

URL = "https://raw.githubusercontent.com/PolyAI-LDN/task-specific-datasets/master/banking_data/test.csv"
TOPICS = {
    "card_arrival": "card_delivery",
    "lost_or_stolen_card": "lost_card",
    "compromised_card": "card_misused",
    "declined_card_payment": "payment_declined",
    "pending_card_payment": "payment_pending",
    "Refund_not_showing_up": "refund_missing",
    "transfer_not_received_by_recipient": "transfer_missing",
    "exchange_rate": "exchange_rate",
    "change_pin": "change_pin",
    "terminate_account": "close_account",
}

rows = list(csv.DictReader(io.StringIO(urllib.request.urlopen(URL).read().decode())))
random.seed(1)
cases = []
for source, topic in TOPICS.items():
    texts = [row["text"].strip() for row in rows if row["category"] == source]
    for text in random.sample(texts, 20):
        cases.append({"id": f"{topic}-{len(cases) % 20 + 1:02d}", "text": text, "expected": topic})
json.dump(cases, open("data/cases.json", "w"), indent=1, ensure_ascii=False)
print(len(cases), "cases")

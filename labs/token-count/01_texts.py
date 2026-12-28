"""The same content in several languages and formats, counted by several tokenizers.

Compares the counts with the rule "characters divided by four". Tokenizers run locally and need no key.
Usage: python 01_texts.py
"""
import json
import sys

import tiktoken
from transformers import AutoTokenizer

LANGUAGES = {
    "English": "Your parcel left our warehouse on Tuesday and should arrive within three working days. If the box is damaged, take a photo before you open it and send it to us together with your order number. We will refund the full amount or send a new item, whichever you prefer.",
    "German": "Ihr Paket hat unser Lager am Dienstag verlassen und sollte innerhalb von drei Werktagen ankommen. Wenn der Karton beschädigt ist, machen Sie vor dem Öffnen ein Foto und schicken Sie es uns zusammen mit Ihrer Bestellnummer. Wir erstatten den vollen Betrag oder senden einen neuen Artikel, ganz wie Sie möchten.",
    "Polish": "Twoja paczka opuściła nasz magazyn we wtorek i powinna dotrzeć w ciągu trzech dni roboczych. Jeśli karton jest uszkodzony, zrób zdjęcie przed otwarciem i wyślij je nam razem z numerem zamówienia. Zwrócimy całą kwotę albo wyślemy nowy produkt, jak wolisz.",
    "Ukrainian": "Ваша посилка залишила наш склад у вівторок і має прибути протягом трьох робочих днів. Якщо коробка пошкоджена, зробіть фото перед відкриттям і надішліть його нам разом із номером замовлення. Ми повернемо повну суму або надішлемо новий товар, як вам зручніше.",
    "Japanese": "お荷物は火曜日に当社の倉庫を出発し、3営業日以内に到着する予定です。箱が破損している場合は、開封する前に写真を撮り、注文番号と一緒にお送りください。全額返金または新しい商品の発送のいずれかご希望の方法で対応いたします。",
}
ROWS = [{"order_id": 70112 + i, "product": name, "quantity": i % 4 + 1, "unit_price": price, "status": status} for i, (name, price, status) in enumerate([("City backpack", 89.9, "sent"), ("Leather wallet", 45.0, "paid"), ("Travel bag", 129.5, "returned"), ("Laptop sleeve", 39.0, "sent"), ("Belt", 25.75, "paid"), ("Weekend bag", 149.0, "sent"), ("Card holder", 19.9, "paid"), ("Gym bag", 59.0, "returned")])]
KEYS = list(ROWS[0])
FORMATS = {
    "JSON, indented": json.dumps(ROWS, indent=2),
    "JSON, one line": json.dumps(ROWS, separators=(",", ":")),
    "XML": "<orders>" + "".join("<order>" + "".join(f"<{k}>{row[k]}</{k}>" for k in KEYS) + "</order>" for row in ROWS) + "</orders>",
    "Markdown table": "| " + " | ".join(KEYS) + " |\n|" + "---|" * len(KEYS) + "\n" + "\n".join("| " + " | ".join(str(row[k]) for k in KEYS) + " |" for row in ROWS),
    "CSV": ",".join(KEYS) + "\n" + "\n".join(",".join(str(row[k]) for k in KEYS) for row in ROWS),
}
OTHERS = {
    "UUID": "3f2b8c1e-9d47-4a6b-8e21-5c7d9f0a1b34",
    "date and time": "2026-12-28T17:42:09.318Z",
    "base64, 100 characters": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==ABCD",
    "a long link": "https://shop.example.com/products/city-backpack?utm_source=newsletter&utm_campaign=winter_2026&ref=a8f3e1",
}
MODELS = {"DeepSeek": "deepseek-ai/DeepSeek-V4.1-Flash", "Mistral": "mistralai/Mistral-7B-Instruct-v0.3", "Qwen2.5": "Qwen/Qwen2.5-0.5B-Instruct"}


def counters():
    """name -> function that counts tokens; tokenizers that cannot be loaded are reported and skipped."""
    result = {}
    try:
        encoding = tiktoken.get_encoding("o200k_base")
        result["GPT o200k"] = lambda text: len(encoding.encode(text))
    except Exception as error:
        print("no o200k_base:", str(error)[:90], file=sys.stderr)
    for name, model in MODELS.items():
        try:
            tokenizer = AutoTokenizer.from_pretrained(model)
            result[name] = lambda text, t=tokenizer: len(t(text, add_special_tokens=False).input_ids)
        except Exception as error:
            print(f"no {model}:", str(error)[:90].replace("\n", " "), file=sys.stderr)
    return result


def main():
    count = counters()
    for title, texts in (("languages", LANGUAGES), ("formats", FORMATS), ("other strings", OTHERS)):
        print(f"\n{title:<26}{'characters':>11}{'/ 4':>6}" + "".join(f"{name:>12}" for name in count))
        for name, text in texts.items():
            print(f"{name:<26}{len(text):>11}{len(text) / 4:>6.0f}" + "".join(f"{f(text):>12}" for f in count.values()))


if __name__ == "__main__":
    main()

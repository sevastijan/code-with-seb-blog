"""Asks a model over the API of OpenRouter. Keeps every reply on disk, so a second run costs nothing."""
import concurrent.futures
import hashlib
import json
import os
import time
import urllib.error
import urllib.request

URL = "https://openrouter.ai/api/v1/chat/completions"


class Remote:
    """Has the same method as the local model, but gives no probabilities."""

    def __init__(self, name):
        if not name.endswith(":free"):
            raise ValueError("Only free models, so that a mistake costs nothing")
        self.name = name

    def one(self, chat, tokens):
        """Asks once, and waits when the free limit is reached."""
        body = {"model": self.name, "messages": chat, "max_tokens": max(tokens, 32), "temperature": 0, "reasoning": {"enabled": False}}
        path = f"data/replies/{hashlib.sha256(json.dumps(body).encode()).hexdigest()[:24]}.json"
        if os.path.exists(path):
            return json.load(open(path))
        for attempt in range(8):
            request = urllib.request.Request(URL, json.dumps(body).encode(), {
                "Content-Type": "application/json", "Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}"})
            try:
                reply = json.load(urllib.request.urlopen(request, timeout=90))
                text = reply["choices"][0]["message"]["content"]
                if text:
                    json.dump(text.strip(), open(path, "w"))
                    return text.strip()
            except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, KeyError) as error:
                if getattr(error, "code", 429) not in (408, 429, 500, 502, 503):
                    raise
            time.sleep(4 * (attempt + 1))
        raise RuntimeError("No reply after 8 attempts")

    def run(self, chats, tokens, with_first=False):
        """Asks all questions, a few at a time."""
        os.makedirs("data/replies", exist_ok=True)
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            return list(pool.map(lambda chat: self.one(chat, tokens), chats)), None


def load(name, local):
    """Picks the remote model for names with a provider and :free, and the local one otherwise."""
    return Remote(name) if name.endswith(":free") else local(name)

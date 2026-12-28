import json
import pathlib
import sys
import urllib.request

sys.path[:0] = ["generated/python", "generated"]
import openapi_client  # noqa: E402
from pydantic_models import Order  # noqa: E402

BASE = "http://127.0.0.1:4010"


def generated(case: str):
    """Client from openapi-generator."""
    config = openapi_client.Configuration(host=f"{BASE}/{case}")
    with openapi_client.ApiClient(config) as api:
        return openapi_client.DefaultApi(api).get_order("ord_1")


def pydantic_models(case: str):
    """Pydantic models from datamodel-code-generator, loaded by hand."""
    with urllib.request.urlopen(f"{BASE}/{case}/orders/ord_1") as response:
        return Order.model_validate(json.load(response))


for name, load in {"Python, openapi-generator": generated, "Python, datamodel-code-generator": pydantic_models}.items():
    for case in pathlib.Path("specs/cases.txt").read_text().split("\n"):
        try:
            o = load(case)
            created = getattr(o, "created_at", None) or getattr(o, "createdAt", None)
            status = getattr(o.status, "value", o.status)
            seen = [o.number, status, o.total, created, o.note, o.customer and o.customer.name]
            print(name, case, "read", " | ".join(map(str, seen)), sep="\t")
        except Exception as error:  # the lab records every kind of failure
            print(name, case, "ERROR", " ".join(str(error).split())[:160], sep="\t")

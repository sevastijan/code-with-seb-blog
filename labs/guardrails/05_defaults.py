"""Lists the switches in LiteLLM guard settings that decide what a broken guard does."""

import importlib
import pkgutil
import re

import litellm.types.proxy.guardrails.guardrail_hooks as hooks
from pydantic import BaseModel

SWITCH = re.compile(r"^(unreachable_fallback|fallback_on_error|fail_open|fail_on_error|block_on_error)$")

found = {}
for item in pkgutil.iter_modules(hooks.__path__):
    module = importlib.import_module(f"{hooks.__name__}.{item.name}")
    for model in vars(module).values():
        if isinstance(model, type) and issubclass(model, BaseModel) and model.__module__ == module.__name__:
            for name, field in model.model_fields.items():
                if SWITCH.match(name):
                    found[(item.name, name)] = (field.default, " ".join((field.description or "").split()))

for (hook, name), (default, description) in sorted(found.items()):
    print(f"{hook:22} {name:21} {default!s:12} {description if default is None else ''}")
print(f"\n{len({hook for hook, _ in found})} hooks, {len({name for _, name in found})} names for the switch")

"""A Semantic Kernel plugin inside an agent of Microsoft Agent Framework. Needs both packages.

KernelFunction.as_agent_framework_tool() from the migration guide fails with semantic-kernel 1.48.0 and
agent-framework-core 1.29.0, because it imports a class that has been renamed. This bridge uses only the
name and the description that the decorator has stored on the method.
Usage: python run.py bridge
"""
import inspect

from agent_framework import tool
from agent_framework.openai import OpenAIChatCompletionClient

import shop
from agent_semantic_kernel import ShopPlugin


def tools_of(plugin):
    """Turns every @kernel_function method of a plugin object into a tool."""
    methods = [method for _, method in inspect.getmembers(plugin, inspect.ismethod) if hasattr(method, "__kernel_function__")]
    return [tool(name=m.__kernel_function_name__, description=getattr(m, "__kernel_function_description__", None))(m) for m in methods]


async def run(model, url):
    client = OpenAIChatCompletionClient(model=model, base_url=url, api_key="fake")
    agent = client.as_agent(instructions=shop.INSTRUCTIONS, tools=tools_of(ShopPlugin()))
    return (await agent.run(shop.QUESTION)).text

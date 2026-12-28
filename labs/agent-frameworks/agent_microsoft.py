"""The shop agent in Microsoft Agent Framework 1.x."""
from agent_framework.openai import OpenAIChatCompletionClient

import shop


async def run(model, url):
    client = OpenAIChatCompletionClient(model=model, base_url=url, api_key="fake")
    agent = client.as_agent(instructions=shop.INSTRUCTIONS, tools=[shop.get_order, shop.get_parcel])
    return (await agent.run(shop.QUESTION)).text


async def run_strict(model, url):
    client = OpenAIChatCompletionClient(model=model, base_url=url, api_key="fake")
    client.function_invocation_configuration["max_iterations"] = shop.MAX_ROUNDS
    agent = client.as_agent(instructions=shop.INSTRUCTIONS, tools=[shop.safe(shop.get_order), shop.safe(shop.get_parcel)])
    response = await agent.run(shop.QUESTION)
    return shop.checked(response.text, response.finish_reason)

"""The shop agent in Semantic Kernel 1.x."""
from openai import AsyncOpenAI
from semantic_kernel.agents import ChatCompletionAgent
from semantic_kernel.connectors.ai.function_choice_behavior import FunctionChoiceBehavior
from semantic_kernel.connectors.ai.open_ai import OpenAIChatCompletion
from semantic_kernel.functions import kernel_function

import shop


class ShopPlugin:
    """The two tools, wrapped in the way that Semantic Kernel expects."""

    @kernel_function(name="get_order", description=shop.get_order.__doc__)
    def get_order(self, order_id: int) -> str:
        return shop.get_order(order_id)

    @kernel_function(name="get_parcel", description=shop.get_parcel.__doc__)
    def get_parcel(self, parcel_id: str) -> str:
        return shop.get_parcel(parcel_id)


async def run(model, url):
    service = OpenAIChatCompletion(ai_model_id=model, async_client=AsyncOpenAI(base_url=url, api_key="fake"))
    agent = ChatCompletionAgent(service=service, name="Support", instructions=shop.INSTRUCTIONS, plugins=[ShopPlugin()])
    return str(await agent.get_response(messages=shop.QUESTION))


class SafeShopPlugin:
    """The same tools, with errors hidden from the model."""

    @kernel_function(name="get_order", description=shop.get_order.__doc__)
    def get_order(self, order_id: int) -> str:
        return shop.safe(shop.get_order)(order_id)

    @kernel_function(name="get_parcel", description=shop.get_parcel.__doc__)
    def get_parcel(self, parcel_id: str) -> str:
        return shop.safe(shop.get_parcel)(parcel_id)


async def run_strict(model, url):
    service = OpenAIChatCompletion(ai_model_id=model, async_client=AsyncOpenAI(base_url=url, api_key="fake"))
    agent = ChatCompletionAgent(
        service=service,
        name="Support",
        instructions=shop.INSTRUCTIONS,
        plugins=[SafeShopPlugin()],
        function_choice_behavior=FunctionChoiceBehavior.Auto(maximum_auto_invoke_attempts=shop.MAX_ROUNDS),
    )
    message = (await agent.get_response(messages=shop.QUESTION)).message
    return shop.checked(str(message), message.finish_reason)

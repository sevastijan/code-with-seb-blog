"""The shop agent in LangChain 1.x."""
from langchain.agents import create_agent
from langchain.agents.middleware import ModelCallLimitMiddleware
from langchain_openai import ChatOpenAI

import shop


async def run(model, url):
    chat = ChatOpenAI(model=model, base_url=url, api_key="fake")
    agent = create_agent(chat, tools=[shop.get_order, shop.get_parcel], system_prompt=shop.INSTRUCTIONS)
    result = await agent.ainvoke({"messages": [{"role": "user", "content": shop.QUESTION}]})
    return result["messages"][-1].text


async def run_strict(model, url):
    chat = ChatOpenAI(model=model, base_url=url, api_key="fake")
    agent = create_agent(
        chat,
        tools=[shop.safe(shop.get_order), shop.safe(shop.get_parcel)],
        system_prompt=shop.INSTRUCTIONS,
        middleware=[ModelCallLimitMiddleware(run_limit=shop.MAX_ROUNDS, exit_behavior="error")],
    )
    result = await agent.ainvoke({"messages": [{"role": "user", "content": shop.QUESTION}]})
    last = result["messages"][-1]
    return shop.checked(last.text, last.response_metadata.get("finish_reason"))

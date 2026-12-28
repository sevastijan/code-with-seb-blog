# Agent framework lab

One shop agent in LangChain, Semantic Kernel and Microsoft Agent Framework, against a fake model that
answers instantly and records each request. No API key needed. Recorded on 2026-12-28 with Python 3.13,
langchain 1.7.1, semantic-kernel 1.48.0, agent-framework-core 1.29.0 and agent-framework-openai 1.19.1.

Use one environment per framework:

```bash
cd labs/agent-frameworks
python3 -m venv lc && lc/bin/pip install langchain langchain-openai
python3 -m venv sk && sk/bin/pip install semantic-kernel agent-framework-openai
python3 -m venv af && af/bin/pip install agent-framework-openai

lc/bin/python run.py langchain              # defaults; "endless" runs for a long time, stop it with Ctrl+C
sk/bin/python run.py semantic_kernel
af/bin/python run.py microsoft
sk/bin/python run.py semantic_kernel --strict    # safe tools, a limit and a check of the finish reason
sk/bin/python run.py bridge                 # a Semantic Kernel plugin in Agent Framework
```

Name single situations to run only these: `run.py microsoft tool-fails endless`.

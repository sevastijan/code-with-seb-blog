# Lab: Python for Node.js developers

Code behind three articles: [Python for Node.js developers](https://www.codewithseb.com/blog/python-for-node-developers),
[asyncio for Node.js developers](https://www.codewithseb.com/blog/python-asyncio-for-node-developers)
and [FastAPI vs Express](https://www.codewithseb.com/blog/fastapi-vs-express).

| Folder | What it does |
|---|---|
| `basics/` | The same expressions in both languages, and one CPU task alone and in four threads |
| `loop/` | Coroutines and promises: start, failure, lost tasks, blocking, timeouts |
| `api/` | The same small API in FastAPI and Express: contract, waiting, throughput |

## Run it

Needs [uv](https://docs.astral.sh/uv/) and Node.js 22 or newer. uv downloads Python.

```bash
./run.sh        # basics and loop, about a minute
./api/run.sh    # both servers, about a minute and a half
```

The published numbers come from Python 3.15.3, Node.js 22.24, FastAPI 0.169.1 and Express 5.3.0
in a Linux container with 4 cores. The load generator ran on the same machine as the servers,
so compare the results with each other and not with other benchmarks.

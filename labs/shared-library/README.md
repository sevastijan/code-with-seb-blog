# Shared library lab

Code for the series on shared libraries and internal SDKs. Needs Node 22 and `npm install`.

| Folder | What it tests | Command |
|---|---|---|
| `bundle` | What one small function costs as a copy, in a shared package and behind HTTP | `node bundle/run.mjs` |
| `breaking` | 15 changes to a TypeScript library: does the consumer still compile and work? | `node breaking/run.mjs` |

Both scripts create their packages in `.work` and delete the folder at the end.

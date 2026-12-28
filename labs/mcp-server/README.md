# MCP server lab

A small MCP server for shop orders, with OAuth and tests, for the MCP server series.
Run on 2026-12-28 with Node.js 22.24, `@modelcontextprotocol/server` 2.6.0 and the 2026-07-28 revision of the protocol.
Node runs the TypeScript files directly, so there is no build step.

```bash
npm install
npm test                    # 20 tests, no network
npm run check:mistakes      # six common mistakes and what they cause
npm run check:tokens        # nine tokens against two servers
npm run check:mutations     # twelve mistakes against four test files, about 40 seconds
node checks/client-flow.ts  # every request of an OAuth login without a user
node checks/versions.ts     # old clients against a changed server
```

Try the server by hand:

```bash
npx @modelcontextprotocol/inspector --cli -e SHOP_CUSTOMER=anna node src/stdio.ts \
  --protocol-era modern --method tools/call --tool-name search_orders --tool-arg limit=2
```

| Path | What it is |
|---|---|
| `src/server.ts` | The three tools |
| `src/stdio.ts` | Start as a local process |
| `src/auth.ts`, `src/http.ts` | Token check and start over HTTP |
| `test/` | Contract, behaviour, auth and stdio tests |
| `checks/` | The experiments from the articles, with a fake login service |

The orders and customers are generated. `src/http.ts` needs `MCP_RESOURCE` and `MCP_ISSUER`.

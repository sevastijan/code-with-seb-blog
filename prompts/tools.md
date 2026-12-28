# External Tools: Treg and OpenRouter

The pipeline works without either of them. Use them where they replace a guess
with a measurement. If a tool is missing, refused or out of funds, take the
fallback and record it. Never stop the pipeline because of a tool.

## Who does what

| Step | Tool | Why | Fallback |
|---|---|---|---|
| 1 SEO Analysis | Treg: keyword volume and difficulty | Volumes used to be invented | `metricsSource: "unavailable"`, both numbers `null` |
| 2 Competitor Analysis | Treg: Google SERP | Real positions, People Also Ask, related searches | WebSearch |
| 3 Deep Research | WebSearch, direct fetch, `gh api` | Primary sources are free to read | none needed |
| 7 Validation | OpenRouter: `scripts/cross-review.mjs` | The model that wrote the draft is a poor judge of it | Skip, set `crossReview.status: "skipped"` |

Do not use OpenRouter to write articles, and do not use Treg to answer a
question that official documentation answers.

## Treg

Available as an MCP connector (`catalog_search`, `catalog_get`, `call`).

**Keywords.** One request covers a whole batch, so collect every keyword of an
article (or a whole series) first and send one call:

```json
{
  "endpoint_id": "seranking.google.keywords.volume",
  "query": { "source": "us" },
  "body": { "keywords": ["pgvector", "hnsw index"] },
  "max_cost_usd": 0.02,
  "response_fields": ["[].keyword", "[].volume", "[].difficulty", "[].is_data_found"]
}
```

The price is per request, not per keyword ($0.0179 when checked on 2026-12-28).

`is_data_found: false` means the provider has no data. It does not mean zero
searches. Store `null`, never `0` and never an estimate.

**SERP.** Use the daily free quota first:

```json
{ "endpoint_id": "treg.google.serp.organic:free", "params": { "q": "pgvector hnsw index not used" } }
```

Take positions, `people_also_ask` and `related_searches` from the response.

**Budget.** Up to $0.05 per article and $0.10 per series plan without asking.
Say the expected cost before a batch. Anything above that needs a yes from Seb.
Always pass `max_cost_usd` on a paid call, and `idempotency_key` when retrying.

## OpenRouter

`scripts/cross-review.mjs` sends the finished draft to a model from a different
vendor and returns a list of suspicious claims.

```bash
OPENROUTER_API_KEY=... node scripts/cross-review.mjs content/blog/<slug>.mdx
```

- The key comes from the environment or `.env.local`. Use a key created for this
  blog, never one that belongs to another product.
- In a cloud environment where a proxy adds the key for `openrouter.ai`, run it as
  `NODE_USE_ENV_PROXY=1 OPENROUTER_API_KEY=injected-by-proxy node scripts/cross-review.mjs <file>`.
  Node ignores `HTTPS_PROXY` without the first variable, and the request fails with 401. The owner approved this setup for scheduled runs.
- One review costs about $0.09 (measured on 2026-12-28 on a 2,000-word article).
- Without a key the script exits with code 0 and prints `skipped`.
- Requests set `zdr: true` and `data_collection: "deny"`.
- `OPENROUTER_REVIEW_MODEL` overrides the default model. Keep it outside the
  Anthropic family, otherwise the review is not independent.
- The reviewer is a lead generator, not an authority. Check each finding against
  the primary source, then fix the article or record why the finding is wrong.

## What to record in topic.json

```json
{
  "seo": { "metricsSource": "treg:seranking.google.keywords.volume", "dateChecked": "2026-12-28" },
  "competitors": { "serpSource": "treg.google.serp.organic" },
  "toolCosts": [{ "tool": "treg", "endpoint": "seranking.google.keywords.volume", "usd": 0.0179 }]
}
```

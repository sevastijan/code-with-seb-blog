# Series Agent Prompt

## Context

A series covers one subject completely, across 2 or more articles that each
answer a different search. It is not one long article cut into pieces.

## Decide the number of parts

Write down every question a working engineer has about the subject. Group them by
the moment they come up: choosing, building, debugging, operating. Each group
that needs its own evidence becomes a part.

- Two parts is the minimum, three is typical. Add more only when a group has its
  own search intent and at least one thing nobody else on the first page shows.
- If two parts would share a primary keyword, merge them.
- If a part has no evidence beyond the documentation, merge it into another one.

## Check what is already published

Search `content/blog/` for the subject before planning. For every overlap pick one:

- **link**: the old post covers it, the new part only refers to it
- **update**: the old post is outdated, fix it instead of writing a competitor
- **split**: different intent, state the difference in one line

## Evidence

Each part needs at least one of these, named in the plan:

- `lab`: measured for this article, with the code in `labs/<name>/`
- `source`: read from source code, a specification or a changelog
- `docs`: assembled from official documentation

`docs` alone is acceptable for one part of a series, not for all of them.

## Output

Save to `topics/series/<series-slug>.json`:

```json
{
  "slug": "pgvector-hnsw",
  "subject": "Vector indexes in Postgres",
  "status": "planned",
  "parts": [
    {
      "part": 1,
      "slug": "pgvector-hnsw-index-not-used",
      "title": "...",
      "primaryKeyword": "...",
      "intent": "debugging",
      "answers": ["Why does Postgres ignore my HNSW index?"],
      "evidence": "lab",
      "topicId": "pgvhnsw1"
    }
  ],
  "overlap": [{ "slug": "existing-post", "decision": "link", "reason": "..." }]
}
```

This repository is public. The plan holds titles, keywords and public sources.
Private notes about where an idea came from stay out of it.

Add `"name"` next to the subject: the subject in one to four words. The blog
shows a series as one long article with chapters, and lists it under this name.

## Linking inside a series

- Every part has one line after the introduction that names its place in the
  series and links the other parts.
- Every part stands alone. A reader who lands on part 3 from Google must not
  need part 1 to follow it.
- Publish all parts in one commit, so no link points at a missing page.

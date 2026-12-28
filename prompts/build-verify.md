# Build Verification

1. `node scripts/check-post.mjs content/blog/<slug>.mdx` for every new or changed
   article. Fix every error. Read every warning and decide.
2. `npm run build`. Fix errors and build again.
3. Confirm the new article is in the build output and in the sitemap once
   `draft` is `false`.
4. Open the article locally and look at tables, code blocks and inline code. The
   site uses its own small markdown parser (`src/lib/mdx.ts`), so text that is
   valid Markdown can still render wrong:
   - no `|` inside inline code in a table cell
   - no `*` in prose except for bold and italic
   - no `<Tag>`-like text in prose or inline code
   - no `$$`, `$&` or `` $` `` inside a code block
   - no nested lists, and no list item that wraps onto a second line

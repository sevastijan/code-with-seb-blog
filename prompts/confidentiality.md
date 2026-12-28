# Confidentiality and Honesty Check

The blog and this repository are both public. Git history is public too, so a
draft committed here is already published. Run this check before the first commit
of any article, topic file or series plan.

## Never write

- Names of clients, employers or private products, unless Seb approved the
  mention for this article
- Details that identify a client without the name: the combination of industry,
  city and feature is usually enough
- Internal numbers: costs, traffic, revenue, thresholds, error rates
- Weaknesses of a system that is live: a missing limit, an unpatched version, a
  shared token
- File paths, table names, environment variables or code copied from a private
  repository
- That something is missing from Seb's experience, or notes from his private
  documents

## How to use real experience

Keep the lesson, rebuild the example. Take the problem, move it to a neutral
domain, and write new code for it. If the numbers matter, measure them again in
`labs/` on generated data and publish that measurement.

## First person

Write "I measured", "I built" or "in production" only when it is true and can be
shown. Allowed without asking:

- a measurement made for this article, with the lab in the repository
- something already stated on the site or in a published post

Everything else is written without a personal claim: "a common way to end up
here", "suppose a catalogue search". An invented war story is a false claim, even
a harmless one.

## Automatic part

`node scripts/check-post.mjs content/blog/<slug>.mdx` compares the text with
`.private-terms`, a local list that git ignores. One term per line. The script
fails when a term appears and warns when the file is missing. It cannot see an
indirect description, so the manual check above is still required.

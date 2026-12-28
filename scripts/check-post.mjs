#!/usr/bin/env node
/**
 * Deterministic pre-publish checks for blog articles.
 *
 * Usage: node scripts/check-post.mjs content/blog/a.mdx [content/blog/b.mdx ...]
 * Exits with 1 when any file has an error. Warnings do not change the exit code.
 */
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BLOG_DIR = join(ROOT, 'content/blog');
const PRIVATE_TERMS = join(ROOT, '.private-terms');
const CATEGORIES = ['AI', 'Development', 'Architecture', 'Career'];

/** Local, git-ignored list of names that must never appear in a public article. */
const loadPrivateTerms = () =>
  existsSync(PRIVATE_TERMS)
    ? readFileSync(PRIVATE_TERMS, 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
    : null;

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Matches a term only when it is not part of a longer word. */
const mentions = (text, term) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{N}])`, 'iu').test(text);

/**
 * @param {string} file - Path of the article
 * @param {string[] | null} privateTerms - Null when the local list is missing
 * @returns {{ errors: string[], warnings: string[], words: number }}
 */
export function checkPost(file, privateTerms) {
  const raw = readFileSync(file, 'utf8');
  const { data, content } = matter(raw);
  const slug = basename(file).replace(/\.mdx?$/, '');
  const errors = [];
  const warnings = [];

  const codeBlocks = content.match(/```[\s\S]*?```/g) ?? [];
  const withoutBlocks = content.replace(/```[\s\S]*?```/g, '');
  const inlineCode = withoutBlocks.match(/`[^`\n]+`/g) ?? [];
  const prose = withoutBlocks.replace(/`[^`\n]+`/g, '');

  // Frontmatter
  for (const key of ['title', 'date', 'category', 'tags', 'excerpt']) {
    if (!data[key]) errors.push(`frontmatter: missing "${key}"`);
  }
  if (typeof data.draft !== 'boolean') errors.push('frontmatter: "draft" must be true or false');
  if (data.category && !CATEGORIES.includes(data.category)) {
    errors.push(`frontmatter: unknown category "${data.category}"`);
  }
  if (data.title?.length > 70) warnings.push(`title has ${data.title.length} characters, aim for 60`);
  if (data.excerpt && (data.excerpt.length < 120 || data.excerpt.length > 165)) {
    warnings.push(`excerpt has ${data.excerpt.length} characters, aim for 150-160`);
  }
  if (data.tags?.length > 5) warnings.push('more than 5 tags');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) errors.push(`slug "${slug}" is not lowercase-hyphenated`);
  if (slug.length > 60) warnings.push(`slug has ${slug.length} characters`);

  // Structure
  if (/^# /m.test(withoutBlocks)) errors.push('content has an H1, the title is already in frontmatter');
  for (const heading of ['## References', '### Sources', '### Further Reading']) {
    if (!content.includes(heading)) errors.push(`missing "${heading}"`);
  }
  if (!content.trimEnd().endsWith('~Seb 👊')) errors.push('missing signature at the end');
  if ((content.match(/```/g) ?? []).length % 2) errors.push('unclosed code block');
  if (codeBlocks.some((block) => /^```\s*\n/.test(block))) warnings.push('code block without a language');

  // Links
  for (const [, target] of content.matchAll(/\]\(\/blog\/([^)#\s]+)[^)]*\)/g)) {
    if (!existsSync(join(BLOG_DIR, `${target}.mdx`)) && !existsSync(join(BLOG_DIR, `${target}.md`))) {
      errors.push(`broken internal link: /blog/${target}`);
    }
  }
  const internalLinks = (content.match(/\]\(\/blog\//g) ?? []).length;
  if (internalLinks < 3) warnings.push(`${internalLinks} internal links, aim for 3-7`);
  if (/\]\(http:\/\//.test(content)) warnings.push('external link over http');

  // Pitfalls of the custom parser in src/lib/mdx.ts
  if (codeBlocks.some((block) => /\$\$|\$&|\$`|\$'/.test(block))) {
    errors.push('code block contains $$, $&, $` or $\', which the parser rewrites');
  }
  if (inlineCode.some((code) => /<\/?[a-z]/i.test(code))) {
    errors.push('inline code contains a tag-like "<x", which renders as HTML');
  }
  if (inlineCode.some((code) => code.includes('*'))) {
    warnings.push('inline code contains *, which can turn into italics');
  }
  if (/<\/?[a-z]/i.test(prose)) warnings.push('prose contains a tag-like "<x"');
  if (withoutBlocks.split('\n').some((line) => line.startsWith('|') && (line.match(/`[^`]*`/g) ?? []).some((code) => code.includes('|')))) {
    errors.push('table cell has inline code with |, which breaks the row');
  }
  if (/^[ \t]+[-*] |^[ \t]+\d+\. /m.test(withoutBlocks)) warnings.push('nested list, the parser does not support it');

  // Style and honesty
  if (prose.includes('—')) errors.push('em dash in prose');
  if (/in this article,? (we|i) will/i.test(prose)) errors.push('banned opening "In this article we will"');
  if (/\b(TODO|FIXME)\b|lorem ipsum|EDITOR NOTES/.test(prose)) errors.push('leftover note or placeholder');
  if (/studies show|experts agree/i.test(prose)) warnings.push('unsourced authority ("studies show")');

  // Confidentiality
  if (privateTerms === null) warnings.push('.private-terms is missing, names were not checked');
  for (const term of privateTerms ?? []) {
    if (mentions(raw, term)) errors.push(`private term: "${term}"`);
  }

  return { errors, warnings, words: prose.split(/\s+/).filter(Boolean).length };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const files = process.argv.slice(2);
  if (files.length === 0) {
    console.error('Usage: node scripts/check-post.mjs <article.mdx> [...]');
    process.exit(2);
  }
  const privateTerms = loadPrivateTerms();
  const results = files.map((file) => ({ file, ...checkPost(file, privateTerms) }));
  for (const { file, errors, warnings, words } of results) {
    console.log(`${errors.length ? 'FAIL' : 'OK  '} ${file} (${words} words)`);
    errors.forEach((message) => console.log(`  error   ${message}`));
    warnings.forEach((message) => console.log(`  warning ${message}`));
  }
  process.exit(results.some(({ errors }) => errors.length) ? 1 : 0);
}

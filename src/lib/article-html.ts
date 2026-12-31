import { articlePath, type Chapter } from './articles';
import { highlight } from './highlight';
import { getPostBySlug, parseMarkdown } from './mdx';

/** A second-level heading of a chapter, for the contents. */
export interface Heading {
  id: string;
  title: string;
}

/** A chapter ready for the page. */
export interface RenderedChapter extends Chapter {
  html: string;
  headings: Heading[];
}

const CODE_BLOCK =
  /<div class="code-block-wrapper" data-language="([^"]*)">[\s\S]*?<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre><\/div>/g;

const NUMBER = '(?:\\d|one|two|three|four|five|six)';
/** A paragraph that says which part of a series the post is. */
const SERIES_NOTE = new RegExp(
  `\\bpart ${NUMBER} of\\b[^.]*\\bseries\\b|\\bthis is part ${NUMBER}\\b|\\bthis is the (?:first|second|third|last) part of\\b`,
  'i',
);
/** A sentence that points at other parts, or makes no sense once such a sentence is gone. */
const ABOUT_PARTS = new RegExp(
  `\\bparts? ${NUMBER}\\b|\\bseries\\b|^(?:you can read this one|the first three|the final switch|do that|both) `,
  'i',
);
const SIGNATURE = /(?:<hr[^>]*>\s*)?<p[^>]*>\s*~\s*Seb[\s\S]*?<\/p>\s*$/;

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const entities = (text: string) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

/** Replaces the code blocks and tables of the parser with those of the design. */
function restyle(html: string): string {
  return html
    .replace(
      CODE_BLOCK,
      (_, language: string, code: string) =>
        `<div class="code"><span>${language}</span><button type="button" data-copy>Copy</button><pre tabindex="0"><code>${highlight(code, language)}</code></pre></div>`,
    )
    .replace(/<div class="prose-table-wrapper">/g, '<div class="wide" tabindex="0">');
}

/** Points links to other posts at their place inside a long article. */
function linkChapters(html: string): string {
  return html.replace(
    /href="(?:https:\/\/www\.codewithseb\.com)?\/blog\/([a-z0-9-]+)\/?"/g,
    (_, slug: string) => `href="${articlePath(slug)}"`,
  );
}

/** Drops what only makes sense in a separate post: notes about parts, and the signature before the end. */
function dropSeriesNotes(html: string, isLast: boolean): string {
  const joined = html.replace(
    /<p class="prose-p">([\s\S]*?)<\/p>/g,
    (paragraph, inside: string) => {
      if (!SERIES_NOTE.test(textOf(paragraph))) return paragraph;
      const rest = inside
        .split(/(?<=[.!?])\s+/)
        .filter((sentence) => !ABOUT_PARTS.test(textOf(sentence)));
      return rest.length ? `<p class="prose-p">${rest.join(' ')}</p>` : '';
    },
  );
  return isLast ? joined : joined.replace(SIGNATURE, '');
}

/** Gives every heading an id that no other chapter uses, and moves links on the page along with it. */
function uniqueIds(html: string, taken: Set<string>): string {
  const renamed = new Map<string, string>();
  const result = html.replace(
    /(<h[2-4] id=")([^"]*)(")/g,
    (_, before: string, id: string, after: string) => {
      let unique = id || 'section';
      for (let n = 2; taken.has(unique); n++) unique = `${id}-${n}`;
      taken.add(unique);
      if (!renamed.has(id)) renamed.set(id, unique);
      return before + unique + after;
    },
  );
  return result.replace(/href="#([^"]+)"/g, (link, id: string) =>
    renamed.has(id) ? `href="#${renamed.get(id)}"` : link,
  );
}

/** Lists the second-level headings of rendered HTML. */
function headingsOf(html: string): Heading[] {
  return [...html.matchAll(/<h2 id="([^"]*)"[^>]*>([\s\S]*?)<\/h2>/g)].map(([, id, title]) => ({
    id,
    title: entities(textOf(title)),
  }));
}

/**
 * Renders chapters for one page.
 * @param chapters Chapters in reading order. A single chapter keeps its text as it was written.
 */
export function renderChapters(chapters: Chapter[]): RenderedChapter[] {
  const taken = new Set(chapters.map((chapter) => chapter.slug));

  return chapters.map((chapter, index) => {
    const parsed = parseMarkdown(getPostBySlug(chapter.slug)?.content ?? '');
    const joined =
      chapters.length > 1 ? dropSeriesNotes(parsed, index === chapters.length - 1) : parsed;
    const html = uniqueIds(linkChapters(restyle(joined)), taken);
    return { ...chapter, html, headings: headingsOf(html) };
  });
}

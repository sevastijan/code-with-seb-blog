import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

/** English articles. The Polish translations in `content/blog/pl` are kept as files and are not published. */
const postsDirectory = path.join(process.cwd(), 'content/blog');
const WORDS_PER_MINUTE = 200;

export interface PostMeta {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  category: string;
  readTime: string;
  author?: string;
  coverImage?: string;
  tags?: string[];
  featured?: boolean;
  draft?: boolean;
}

export interface Post extends PostMeta {
  content: string;
}

/** Lists the slugs of all articles, drafts included. */
export function getPostSlugs(): string[] {
  return fs
    .readdirSync(postsDirectory)
    .filter((file) => /\.mdx?$/.test(file))
    .map((file) => file.replace(/\.mdx?$/, ''));
}

/** Reads one article, or returns null when there is no file for the slug. */
export function getPostBySlug(slug: string): Post | null {
  const fullPath = ['.mdx', '.md']
    .map((extension) => path.join(postsDirectory, `${slug}${extension}`))
    .find((candidate) => fs.existsSync(candidate));
  if (!fullPath) return null;

  const { data, content } = matter(fs.readFileSync(fullPath, 'utf8'));
  const readTime = Math.ceil(content.split(/\s+/g).length / WORDS_PER_MINUTE);

  return {
    slug,
    title: data.title || 'Untitled',
    excerpt: data.excerpt || data.description || '',
    date: data.date
      ? new Date(data.date).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : '',
    category: data.category || 'Uncategorized',
    readTime: `${readTime} min read`,
    author: data.author || 'Sebastian',
    coverImage: data.coverImage || data.cover || null,
    tags: data.tags || [],
    featured: data.featured || false,
    draft: data.draft || false,
    content,
  };
}

/** Lists published articles without their text, newest first. Drafts show only in development. */
export function getAllPosts(): PostMeta[] {
  return getPostSlugs()
    .map((slug) => getPostBySlug(slug))
    .filter((post): post is Post => post !== null)
    .filter((post) => process.env.NODE_ENV === 'development' || !post.draft)
    .map(({ content, ...meta }) => meta)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/**
 * Tells whether a block is a paragraph that only opens with inline markup, such as bold text.
 * Blocks that also hold a list, a table or other block-level HTML must not go inside a paragraph.
 */
function isInlineParagraph(block: string): boolean {
  return (
    /^<(?:a|code|em|strong)[\s>]/.test(block) &&
    !/%%%|<(?:ul|ol|h[1-6]|blockquote|figure|hr|div)[\s>/]/.test(block)
  );
}

// Parse markdown to HTML with custom rendering
export function parseMarkdown(content: string): string {
  // Normalize line endings first
  let html = content.replace(/\r\n/g, '\n');

  // Store code blocks with placeholders to protect them from paragraph processing
  const codeBlocks: string[] = [];

  // Code blocks with language - handle with or without language specifier
  html = html.replace(/```(\w+)?[\s]*\n([\s\S]*?)```/g, (_, lang, code) => {
    const language = lang || 'text';
    const escapedCode = code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .trimEnd();
    const codeBlockHtml = `<div class="code-block-wrapper" data-language="${language}"><div class="code-block-header"><span class="code-block-lang">${language}</span><button class="code-block-copy" data-code="${encodeURIComponent(escapedCode)}">Copy</button></div><pre class="code-block language-${language}"><code class="language-${language}">${escapedCode}</code></pre></div>`;

    // Store and replace with placeholder
    const placeholder = `%%%CODEBLOCK_${codeBlocks.length}%%%`;
    codeBlocks.push(codeBlockHtml);
    return placeholder;
  });

  // Inline code. Tags in it are text, and entities that the author wrote stay as they are.
  html = html.replace(/`([^`]+)`/g, (_, code: string) => {
    const text = code
      .replace(/&(?!#?\w+;)/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `<code class="inline-code">${text}</code>`;
  });

  // Headers with IDs for anchor links
  html = html.replace(/^#### (.+)$/gm, (_, text) => {
    const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return `<h4 id="${id}" class="prose-h4">${text}</h4>`;
  });
  html = html.replace(/^### (.+)$/gm, (_, text) => {
    const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return `<h3 id="${id}" class="prose-h3">${text}</h3>`;
  });
  html = html.replace(/^## (.+)$/gm, (_, text) => {
    const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return `<h2 id="${id}" class="prose-h2">${text}</h2>`;
  });

  // Bold and italic
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Links — external ones open in a new tab so readers don't leave the article
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, href) => {
    const isExternal =
      /^https?:\/\//.test(href) && !href.startsWith('https://www.codewithseb.com');
    return isExternal
      ? `<a href="${href}" class="prose-link" target="_blank" rel="noopener noreferrer">${text}</a>`
      : `<a href="${href}" class="prose-link">${text}</a>`;
  });

  // Images
  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g,
    '<figure class="prose-figure"><img src="$2" alt="$1" class="prose-img" /><figcaption class="prose-figcaption">$1</figcaption></figure>');

  // Blockquotes
  html = html.replace(/^> (.+)$/gm, '<blockquote class="prose-blockquote">$1</blockquote>');

  // Unordered lists
  html = html.replace(/^- (.+)$/gm, '<li class="prose-li">$1</li>');
  html = html.replace(/(<li class="prose-li">.*<\/li>\n?)+/g, '<ul class="prose-ul">$&</ul>');

  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li class="prose-li-ordered">$1</li>');
  html = html.replace(/(<li class="prose-li-ordered">.*<\/li>\n?)+/g, '<ol class="prose-ol">$&</ol>');

  // Horizontal rules
  html = html.replace(/^---$/gm, '<hr class="prose-hr" />');

  // Tables - parse markdown tables into HTML
  const tableBlocks: string[] = [];
  html = html.replace(/((?:^\|.+\|[ ]*\n)+)/gm, (tableMatch) => {
    const rows = tableMatch.trim().split('\n');
    if (rows.length < 2) return tableMatch;

    // Check if second row is separator (|---|---|)
    const isSeparator = (row: string) => /^\|[\s\-:]+\|/.test(row) && !row.replace(/[\s|:\-]/g, '').length;

    let headerRow: string | null = null;
    let dataRows: string[] = [];

    if (isSeparator(rows[1])) {
      headerRow = rows[0];
      dataRows = rows.slice(2);
    } else {
      dataRows = rows;
    }

    const parseRow = (row: string) =>
      row.split('|').slice(1, -1).map(cell => cell.trim());

    let tableHtml = '<div class="prose-table-wrapper"><table class="prose-table">';

    if (headerRow) {
      const headers = parseRow(headerRow);
      tableHtml += '<thead><tr>';
      headers.forEach(h => { tableHtml += `<th>${h}</th>`; });
      tableHtml += '</tr></thead>';
    }

    tableHtml += '<tbody>';
    dataRows.forEach(row => {
      if (!row.trim()) return;
      const cells = parseRow(row);
      tableHtml += '<tr>';
      cells.forEach(c => { tableHtml += `<td>${c}</td>`; });
      tableHtml += '</tr>';
    });
    tableHtml += '</tbody></table></div>';

    const placeholder = `%%%TABLEBLOCK_${tableBlocks.length}%%%`;
    tableBlocks.push(tableHtml);
    return placeholder;
  });

  // Paragraphs (wrap remaining text blocks)
  html = html
    .split('\n\n')
    .map(block => {
      const trimmed = block.trim();
      if (!trimmed) return '';
      // Inline tags open a normal paragraph. Only block-level HTML is left as it is.
      if (trimmed.startsWith('<') && !isInlineParagraph(trimmed)) return trimmed;
      // Check if it's a code block placeholder
      if (trimmed.startsWith('%%%CODEBLOCK_')) return trimmed;
      return `<p class="prose-p">${trimmed.replace(/\n/g, '<br />')}</p>`;
    })
    .join('\n');

  // Restore code blocks from placeholders. A function, because "$'" in a plain replacement has a special meaning.
  codeBlocks.forEach((codeBlock, index) => {
    html = html.replace(`%%%CODEBLOCK_${index}%%%`, () => codeBlock);
  });

  // Restore table blocks from placeholders
  tableBlocks.forEach((tableBlock, index) => {
    html = html.replace(`%%%TABLEBLOCK_${index}%%%`, () => tableBlock);
  });

  return html;
}

/** Ways to cut a Markdown document into passages. */
export const SIZE = 1000;

/** Splits Markdown into blocks, and keeps code blocks in one piece. */
export const blocks = (text) => (text.match(/(?:^```[\s\S]*?^```[^\n]*$|^(?!```)[^\n]*\S[^\n]*(?:\n(?!```)[^\n]*\S[^\n]*)*)/gm) ?? []);

/** Puts blocks together until the next one would not fit. */
export function pack(list) {
  const passages = [];
  let current = '';
  for (const block of list) {
    if (current && current.length + block.length > SIZE) {
      passages.push(current);
      current = '';
    }
    current += (current ? '\n\n' : '') + block;
  }
  if (current) passages.push(current);
  return passages;
}

/** Splits a document before every heading. */
export function sections(text) {
  const result = [[]];
  for (const block of blocks(text)) {
    if (/^#{1,6} /.test(block)) result.push([]);
    result.at(-1).push(block);
  }
  return result.filter((section) => section.length > 0);
}

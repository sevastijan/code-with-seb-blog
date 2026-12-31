'use client';

import type { MouseEvent } from 'react';

const NOTE_TIME = 1600;

/** Copies the code of a block and says so on its button. Selects the code when the browser refuses. */
async function copyCode(button: HTMLButtonElement) {
  const code = button.parentElement?.querySelector('code');
  if (!code) return;
  try {
    await navigator.clipboard.writeText(code.textContent ?? '');
    button.textContent = 'Copied';
  } catch {
    getSelection()?.selectAllChildren(code);
    button.textContent = 'Selected';
  }
  setTimeout(() => {
    button.textContent = 'Copy';
  }, NOTE_TIME);
}

/** Text of a chapter, rendered from Markdown while the site is built. */
export function ChapterText({ html }: { html: string }) {
  const onClick = (event: MouseEvent) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-copy]');
    if (button) void copyCode(button);
  };
  return <div className="text" onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}

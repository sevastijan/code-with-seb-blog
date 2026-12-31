'use client';

import { useRef } from 'react';
import { Bracket } from '../Mark';
import { useReading, type ReadingChapter } from './ReadingProvider';

interface EntryProps {
  id: string;
  title: string;
  current: boolean;
  className?: string;
}

/** A link to a place in the text, with a bracket beside the one being read. */
function Entry({ id, title, current, className }: EntryProps) {
  return (
    <a href={`#${id}`} className={className} aria-current={current || undefined}>
      <Bracket kind="shut" />
      {title}
    </a>
  );
}

/** Headings of one chapter. */
function Headings({ chapter, current }: { chapter: ReadingChapter; current: string | null }) {
  return (
    <ol>
      {chapter.headings.map(({ id, title }) => (
        <li key={id}>
          <Entry id={id} title={title} current={id === current} />
        </li>
      ))}
    </ol>
  );
}

/** Contents: chapters with the headings of the one being read, or just headings when there is one chapter. */
function ContentsList() {
  const reading = useReading();
  if (!reading) return null;
  const { chapters, chapter: open, heading } = reading;
  if (chapters.length === 1) return <Headings chapter={chapters[0]} current={heading} />;

  return (
    <ol className="chapters">
      {chapters.map((chapter, i) => (
        <li key={chapter.slug} className={i === open ? 'open' : undefined}>
          <Entry id={chapter.slug} title={chapter.title} current={i === open} className="chapter" />
          <Headings chapter={chapter} current={heading} />
        </li>
      ))}
    </ol>
  );
}

/** Contents beside the text on a wide screen. */
export function SideContents() {
  return (
    <nav className="side" aria-label="On this page">
      <ContentsList />
    </nav>
  );
}

/** Contents above the text on a phone. Folds again once a place is chosen. */
export function FoldedContents() {
  const fold = useRef<HTMLDetailsElement>(null);
  return (
    <details
      ref={fold}
      className="fold"
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('a')) fold.current?.removeAttribute('open');
      }}
    >
      <summary>On this page</summary>
      <ContentsList />
    </details>
  );
}

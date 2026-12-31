'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { RenderedChapter } from '@/lib/article-html';

/** What the bar and the contents need to know about chapters. */
export type ReadingChapter = Pick<RenderedChapter, 'slug' | 'title' | 'headings'>;

interface Reading {
  chapters: ReadingChapter[];
  /** The title of the article is above the screen. */
  started: boolean;
  /** Index of the chapter being read. */
  chapter: number;
  /** Id of the last heading of that chapter above the reading line. */
  heading: string | null;
  minutesLeft: number;
  finished: boolean;
}

interface ReadingProviderProps {
  chapters: ReadingChapter[];
  minutes: number;
  children: ReactNode;
}

/** Distance from the top at which a chapter or a heading counts as being read. */
const READING_LINE = 160;
const BAR_HEIGHT = 60;

const ReadingContext = createContext<Reading | null>(null);

/** Progress through the article around a component, or null outside an article. */
export const useReading = () => useContext(ReadingContext);

/** Measures how far the reader is. Expects the title in #title and the whole text in #text. */
function measure(chapters: ReadingChapter[], minutes: number): Omit<Reading, 'chapters'> {
  const passed = (id: string) =>
    (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < READING_LINE;
  const text = document.getElementById('text')!.getBoundingClientRect();
  const done = Math.min(1, Math.max(0, (innerHeight * 0.7 - text.top) / text.height));
  const chapter = Math.max(0, chapters.filter(({ slug }) => passed(slug)).length - 1);

  return {
    started: document.getElementById('title')!.getBoundingClientRect().bottom < BAR_HEIGHT,
    chapter,
    heading:
      chapters[chapter].headings
        .map(({ id }) => id)
        .filter(passed)
        .at(-1) ?? null,
    minutesLeft: Math.max(1, Math.ceil(minutes * (1 - done))),
    finished: done === 1,
  };
}

/** Follows the scroll through an article and shares the progress with the bar and the contents. */
export function ReadingProvider({ chapters, minutes, children }: ReadingProviderProps) {
  const [progress, setProgress] = useState<Omit<Reading, 'chapters'>>({
    started: false,
    chapter: 0,
    heading: null,
    minutesLeft: minutes,
    finished: false,
  });

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const next = measure(chapters, minutes);
      setProgress((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    schedule();
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', schedule);
    };
  }, [chapters, minutes]);

  return (
    <ReadingContext.Provider value={{ chapters, ...progress }}>{children}</ReadingContext.Provider>
  );
}

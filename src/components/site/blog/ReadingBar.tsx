'use client';

import { Bracket } from '../Mark';
import { useReading } from './ReadingProvider';

/** Title of the chapter being read and the time left. The brackets close into the mark at the end. */
export function ReadingBar() {
  const reading = useReading();
  if (!reading) return null;
  const { chapters, chapter, minutesLeft, finished } = reading;

  return (
    <>
      <p className="reading-title">{chapters[chapter].title}</p>
      <div className={finished ? 'gauge done' : 'gauge'}>
        <Bracket kind="open" />
        <span>{minutesLeft} min left</span>
        <Bracket kind="shut" />
      </div>
    </>
  );
}

import { ImageResponse } from '@vercel/og';
import type { NextRequest } from 'next/server';

export const runtime = 'edge';

const INK = '#08080a';
const PAPER = '#f4f5f8';
const MIST = '#b9bcc7';
const MARK = 'M15 0L0 7L0 12L9.643 16.5L0 21L0 26L15 19L15 14L5.357 9.5L15 5Z';

/** Fonts as plain TTF files, because the picture generator reads neither WOFF2 nor variable fonts. */
const notch = fetch(new URL('../../fonts/stack-sans-notch-share.ttf', import.meta.url)).then(
  (file) => file.arrayBuffer(),
);
const text = fetch(new URL('../../fonts/stack-sans-text-share.ttf', import.meta.url)).then((file) =>
  file.arrayBuffer(),
);

/** Size of the title that keeps it within four lines. */
const titleSize = (title: string) => (title.length > 75 ? 62 : title.length > 45 ? 74 : 92);

/** Draws the picture that social networks show beside a link: the title and the mark. */
export async function GET({ nextUrl: { searchParams } }: NextRequest) {
  const title = searchParams.get('title') || 'I take the hard part.';
  const note = [searchParams.get('category'), searchParams.get('readTime')]
    .filter(Boolean)
    .join(', ');

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '64px 72px',
        backgroundColor: INK,
        color: PAPER,
        fontFamily: 'Text',
      }}
    >
      <svg
        viewBox="0 0 15 26"
        width="432"
        height="749"
        style={{ position: 'absolute', right: '-120px', top: '-60px' }}
      >
        <path d={MARK} fill={PAPER} />
      </svg>
      <div
        style={{
          display: 'flex',
          width: '740px',
          fontFamily: 'Notch',
          fontSize: titleSize(title),
          lineHeight: 0.98,
          letterSpacing: '-0.045em',
        }}
      >
        {title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', fontSize: 28, lineHeight: 1.4 }}>
        <span>codewithseb.com</span>
        {note && <span style={{ color: MIST }}>{note}</span>}
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Notch', data: await notch, weight: 700 },
        { name: 'Text', data: await text, weight: 500 },
      ],
    },
  );
}

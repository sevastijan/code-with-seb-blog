import fs from 'fs';
import path from 'path';

const seriesDirectory = path.join(process.cwd(), 'topics/series');

/** A series: posts that the blog shows as one long article. */
export interface Series {
  name: string;
  slugs: string[];
}

interface SeriesFile {
  subject: string;
  name?: string;
  status?: string;
  parts: { part: number; slug: string }[];
}

/** Reads the published series, with their posts in reading order. */
export function getSeries(): Series[] {
  if (!fs.existsSync(seriesDirectory)) return [];

  return fs
    .readdirSync(seriesDirectory)
    .filter((file) => file.endsWith('.json'))
    .map(
      (file) => JSON.parse(fs.readFileSync(path.join(seriesDirectory, file), 'utf8')) as SeriesFile,
    )
    .filter((series) => series.status === 'published')
    .map((series) => ({
      name: series.name ?? series.subject,
      slugs: [...series.parts].sort((a, b) => a.part - b.part).map((part) => part.slug),
    }));
}

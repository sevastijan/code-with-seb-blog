/** Formats the date of a post, such as "28 December 2026". */
export function formatDay(date: string): string {
  return new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Formats the month of a post, such as "December 2026". */
export function formatMonth(date: string): string {
  return new Date(date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

/** Formats the date of a post for machines, such as "2026-12-28", in every time zone the same. */
export function isoDay(date: string): string {
  return new Date(`${date} UTC`).toISOString().slice(0, 10);
}

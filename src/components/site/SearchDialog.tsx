'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { rankArticles, type SearchEntry } from '@/lib/search';

const SHORT_LIST = 8;
const LONG_LIST = 40;

let index: Promise<SearchEntry[]> | null = null;

/** Loads the search index once, when a reader opens the search for the first time. */
function loadIndex(): Promise<SearchEntry[]> {
  index ??= fetch('/blog/search.json')
    .then((response) => {
      if (!response.ok) throw new Error(`Search index: ${response.status}`);
      return response.json();
    })
    .catch((error) => {
      index = null;
      throw error;
    });
  return index;
}

/** Says how many articles were found and how well they fit. */
function describe(query: string, count: number, exact: boolean): string {
  if (!query.trim()) return 'Newest articles';
  if (!count) return 'Nothing found. Try one shorter term, such as postgres.';
  const found = `${count} ${count === 1 ? 'article' : 'articles'}`;
  return exact ? found : `No article has all these words. Closest: ${found}`;
}

/** Search over all articles. Opens from the bar, with "/" and with Cmd or Ctrl and K. */
export function SearchDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  /** Opens the search with a query, and loads the index when it is not there yet. */
  function open(start = '') {
    if (dialog.current?.open) return;
    setQuery(start);
    setFailed(false);
    dialog.current?.showModal();
    loadIndex().then(setEntries, () => setFailed(true));
  }

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const asked = params.get('q') ?? params.get('tag');
    if (asked) open(asked);

    const onKey = (event: globalThis.KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
      const shortcut = event.key === 'k' && (event.metaKey || event.ctrlKey);
      if (!shortcut && (event.key !== '/' || typing)) return;
      event.preventDefault();
      open();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  /** Moves between the field and the results with the arrow keys. */
  function onArrow(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('input, li a')];
    const next =
      stops.indexOf(document.activeElement as HTMLElement) + (event.key === 'ArrowDown' ? 1 : -1);
    stops[Math.min(stops.length - 1, Math.max(0, next))]?.focus();
  }

  const { found, exact } = rankArticles(entries ?? [], query);
  const status = failed
    ? 'The search did not load. Close it and try again.'
    : entries
      ? describe(query, found.length, exact)
      : 'Loading articles';

  return (
    <>
      <button type="button" onClick={() => open()}>
        Search
      </button>
      <dialog
        ref={dialog}
        className="search-dialog"
        aria-label="Search articles"
        onKeyDown={onArrow}
        onClick={(event) => event.target === dialog.current && dialog.current.close()}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            dialog.current?.querySelector<HTMLAnchorElement>('li a')?.click();
          }}
        >
          <input
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            placeholder="Search articles"
            aria-label="Search articles"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </form>
        <p role="status">{status}</p>
        <ul>
          {found.slice(0, query.trim() ? LONG_LIST : SHORT_LIST).map((entry) => (
            <li key={entry.href}>
              <Link href={entry.href} onClick={() => dialog.current?.close()}>
                <strong>{entry.title}</strong>
                <span>
                  {entry.topic}, {entry.minutes} min
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}

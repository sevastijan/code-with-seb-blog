import { useCallback, useEffect, useRef, useState } from 'react';

/** Cloudflare Turnstile guards the form only when the site has a key for it. */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export const TURNSTILE_SCRIPT =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** The check that a person fills in the form. */
export function useTurnstile() {
  const place = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [token, setToken] = useState('');

  useEffect(() => {
    const { turnstile } = window;
    if (!SITE_KEY || !loaded || !turnstile || !place.current) return;
    const id = turnstile.render(place.current, {
      sitekey: SITE_KEY,
      theme: 'light',
      callback: setToken,
      'expired-callback': () => setToken(''),
      'error-callback': () => setToken(''),
    });
    widget.current = id;
    return () => {
      turnstile.remove(id);
      widget.current = null;
    };
  }, [loaded]);

  /** Asks for a new token, because each one works only once. */
  const reset = useCallback(() => {
    if (!widget.current) return;
    setToken('');
    window.turnstile?.reset(widget.current);
  }, []);

  return {
    enabled: Boolean(SITE_KEY),
    ready: !SITE_KEY || token !== '',
    place,
    token,
    reset,
    onLoad: () => setLoaded(true),
  };
}

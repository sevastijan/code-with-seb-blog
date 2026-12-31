/** Cloudflare Turnstile, loaded by the contact form. */
interface Window {
  turnstile?: {
    render: (el: HTMLElement, options: Record<string, unknown>) => string;
    reset: (widgetId?: string) => void;
    remove: (widgetId: string) => void;
  };
}

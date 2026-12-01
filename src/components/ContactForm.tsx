'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { ArrowUpRight, Check, Loader2 } from 'lucide-react';

type FormStatus = 'idle' | 'sending' | 'success' | 'error';

// Cloudflare Turnstile. The widget only appears when the site key is set.
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const budgetOptions = [
  { value: '$5,000 - $10,000', label: '$5k–10k' },
  { value: '$10,000 - $25,000', label: '$10k–25k' },
  { value: '$25,000 - $50,000', label: '$25k–50k' },
  { value: '$50,000+', label: '$50k+' },
  { value: 'Not sure yet', label: 'Not sure yet' },
];

export function ContactForm() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    budget: '',
    message: '',
  });
  const [status, setStatus] = useState<FormStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaReady, setCaptchaReady] = useState(false);
  const captchaRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !captchaReady) return;
    const turnstile = window.turnstile;
    if (!turnstile || !captchaRef.current) return;

    const widgetId = turnstile.render(captchaRef.current, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: 'dark',
      callback: (token: string) => setCaptchaToken(token),
      'expired-callback': () => setCaptchaToken(''),
      'error-callback': () => setCaptchaToken(''),
    });
    widgetIdRef.current = widgetId;

    return () => {
      turnstile.remove(widgetId);
      widgetIdRef.current = null;
    };
  }, [captchaReady]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    setErrorMessage('');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, turnstileToken: captchaToken }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong.');
      }

      setStatus('success');
      setFormData({ name: '', email: '', company: '', budget: '', message: '' });
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Failed to send message.');
      // A token is single-use, so get a fresh one for the next attempt.
      if (widgetIdRef.current) {
        setCaptchaToken('');
        window.turnstile?.reset(widgetIdRef.current);
      }
    }
  };

  if (status === 'success') {
    return (
      <div className="contact-success">
        <div className="contact-success-icon">
          <Check />
        </div>
        <h3 className="contact-success-title">Message sent</h3>
        <p className="contact-success-text">
          Thanks for reaching out. I&apos;ll get back to you within 24 hours,
          usually much sooner.
        </p>
      </div>
    );
  }

  const inputClasses =
    'w-full px-0 py-4 bg-transparent border-0 border-b border-[var(--c-border)] text-[var(--c-text)] placeholder:text-[var(--c-text-muted)] focus:outline-none focus:border-[var(--c-accent)] transition-colors duration-300';

  return (
    <form onSubmit={handleSubmit} className="contact-form space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
        <div>
          <label htmlFor="name" className="label mb-3 block">
            Name *
          </label>
          <input
            type="text"
            id="name"
            name="name"
            required
            maxLength={100}
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className={inputClasses}
            placeholder="Your name"
            disabled={status === 'sending'}
          />
        </div>
        <div>
          <label htmlFor="email" className="label mb-3 block">
            Email *
          </label>
          <input
            type="email"
            id="email"
            name="email"
            required
            maxLength={254}
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className={inputClasses}
            placeholder="your@email.com"
            disabled={status === 'sending'}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
        <div>
          <label htmlFor="company" className="label mb-3 block">
            Company
          </label>
          <input
            type="text"
            id="company"
            name="company"
            maxLength={150}
            value={formData.company}
            onChange={(e) => setFormData({ ...formData, company: e.target.value })}
            className={inputClasses}
            placeholder="Company name"
            disabled={status === 'sending'}
          />
        </div>
        <div>
          <label className="label mb-3 block">Budget range</label>
          <div className="budget-chips" role="group" aria-label="Budget range">
            {budgetOptions.map((option) => (
              <button
                type="button"
                key={option.value}
                className="budget-chip"
                aria-pressed={formData.budget === option.value}
                onClick={() =>
                  setFormData({
                    ...formData,
                    budget: formData.budget === option.value ? '' : option.value,
                  })
                }
                disabled={status === 'sending'}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="message" className="label mb-3 block">
          Message *
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={5}
          maxLength={5000}
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          className={`${inputClasses} resize-none`}
          placeholder="Tell me about your project..."
          disabled={status === 'sending'}
        />
      </div>

      {TURNSTILE_SITE_KEY && (
        <>
          <Script
            src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
            strategy="afterInteractive"
            onReady={() => setCaptchaReady(true)}
          />
          <div ref={captchaRef} />
        </>
      )}

      {status === 'error' && (
        <p className="text-red-400 text-sm">{errorMessage}</p>
      )}

      <button
        type="submit"
        disabled={status === 'sending' || (!!TURNSTILE_SITE_KEY && !captchaToken)}
        className="btn-magnetic disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {status === 'sending' ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Sending...</span>
          </>
        ) : (
          <>
            <span>Send message</span>
            <ArrowUpRight className="w-5 h-5" />
          </>
        )}
      </button>
    </form>
  );
}

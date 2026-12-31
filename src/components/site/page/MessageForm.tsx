'use client';

import Script from 'next/script';
import { useState, type FormEvent } from 'react';
import { SubmitButton } from '../Button';
import { TURNSTILE_SCRIPT, useTurnstile } from './useTurnstile';

type Status = 'idle' | 'busy' | 'done' | 'error';

/** Budgets as the message shows them. */
const BUDGETS = [
  '$5,000 - $10,000',
  '$10,000 - $25,000',
  '$25,000 - $50,000',
  '$50,000+',
  'Not sure yet',
];
const LABELS: Record<Status, string> = {
  idle: 'Send message',
  busy: 'Sending',
  done: 'Sent',
  error: 'Try again',
};

/** Sends the form and throws the reason when the server refuses it. */
async function send(form: HTMLFormElement, turnstileToken: string) {
  const response = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), turnstileToken }),
  });
  if (response.ok) return;
  const { error } = await response.json().catch(() => ({ error: '' }));
  throw new Error(error || 'The message was not sent.');
}

/** The contact form. */
export function MessageForm() {
  const [status, setStatus] = useState<Status>('idle');
  const [problem, setProblem] = useState('');
  const captcha = useTurnstile();

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'busy' || !captcha.ready) return;
    setStatus('busy');
    try {
      await send(event.currentTarget, captcha.token);
      setStatus('done');
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'The message was not sent.');
      setStatus('error');
      captcha.reset();
    }
  };

  if (status === 'done') {
    return (
      <div className="form sent" role="status">
        <h3>Got it.</h3>
        <p>I read every message myself. You will hear from me within 24 hours.</p>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <label>
        Name
        <input name="name" required maxLength={100} autoComplete="name" />
      </label>
      <label>
        E-mail
        <input name="email" type="email" required maxLength={254} autoComplete="email" />
      </label>
      <label className="wide">
        Company, if there is one
        <input name="company" maxLength={150} autoComplete="organization" />
      </label>
      <label className="wide">
        What are you working on, and where is it stuck?
        <textarea name="message" required rows={4} maxLength={5000} />
      </label>
      <fieldset className="wide">
        <legend>Budget</legend>
        {BUDGETS.map((budget) => (
          <label key={budget}>
            <input type="radio" name="budget" value={budget} />
            <span>{budget}</span>
          </label>
        ))}
      </fieldset>
      {captcha.enabled && (
        <div className="wide">
          <Script src={TURNSTILE_SCRIPT} strategy="afterInteractive" onReady={captcha.onLoad} />
          <div ref={captcha.place} />
        </div>
      )}
      {status === 'error' && (
        <p className="wide problem" role="alert">
          {problem} You can also write to{' '}
          <a href="mailto:hello@codewithseb.com">hello@codewithseb.com</a>.
        </p>
      )}
      <SubmitButton state={captcha.ready ? status : 'off'}>{LABELS[status]}</SubmitButton>
    </form>
  );
}

import { Resend } from 'resend';
import { NextResponse } from 'next/server';
import { resolveMx } from 'dns/promises';
import { confirmationMail, notificationMail, type ContactMessage } from '@/lib/mail/contact';

const resend = new Resend(process.env.RESEND_API_KEY);

/** Inbox of the site. Messages go here, and so do replies to the confirmation. */
const INBOX = 'hello@codewithseb.com';
const SENDER = 'contact@codewithseb.com';

const MAX_BODY_BYTES = 16 * 1024;
const MAX_LENGTH = {
  name: 100,
  email: 254,
  company: 150,
  budget: 50,
  message: 5000,
} as const;

// Best-effort rate limiting. State lives in the memory of one serverless
// instance, so it stops a burst hitting a warm instance but is not a hard
// guarantee across instances or cold starts. Pair it with a platform-level
// rule (Vercel Firewall) or a captcha for real enforcement.
const IP_WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_IP = 3;
const GLOBAL_WINDOW_MS = 60 * 60 * 1000;
const MAX_GLOBAL = 30;
const hitsByIp = new Map<string, number[]>();
let globalHits: number[] = [];

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  globalHits = globalHits.filter((t) => now - t < GLOBAL_WINDOW_MS);
  const ipHits = (hitsByIp.get(ip) ?? []).filter((t) => now - t < IP_WINDOW_MS);

  if (ipHits.length >= MAX_PER_IP || globalHits.length >= MAX_GLOBAL) {
    hitsByIp.set(ip, ipHits);
    return true;
  }

  ipHits.push(now);
  hitsByIp.set(ip, ipHits);
  globalHits.push(now);

  if (hitsByIp.size > 5000) {
    hitsByIp.forEach((hits, key) => {
      if (hits.every((t) => now - t >= IP_WINDOW_MS)) hitsByIp.delete(key);
    });
  }
  return false;
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return (
    forwarded?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

// Browsers always send Origin on a cross-origin-capable POST. Requiring it to
// match our own host rejects other sites and the laziest scripts.
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Placeholder domains people type to get past a form, plus common
// disposable-inbox providers. Easy to sidestep on purpose; it filters junk.
const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'test.co',
  'test.org',
  'domain.com',
  'email.test',
  'a.com',
  'b.co',
  'mailinator.com',
  'guerrillamail.com',
  'sharklasers.com',
  '10minutemail.com',
  'tempmail.com',
  'temp-mail.org',
  'yopmail.com',
  'trashmail.com',
  'getnada.com',
  'dispostable.com',
  'maildrop.cc',
  'throwawaymail.com',
  'fakeinbox.com',
]);
const RESERVED_TLDS = ['test', 'example', 'invalid', 'localhost', 'local'];

function isBlockedDomain(domain: string): boolean {
  const tld = domain.slice(domain.lastIndexOf('.') + 1);
  return BLOCKED_EMAIL_DOMAINS.has(domain) || RESERVED_TLDS.includes(tld);
}

// True when the domain publishes a usable MX record. Fails open on timeouts
// and resolver errors so a DNS hiccup never blocks a genuine enquiry.
async function canReceiveMail(domain: string): Promise<boolean> {
  try {
    const records = await Promise.race([
      resolveMx(domain),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
    ]);
    if (records === null) return true;
    // A single "." exchange is a null MX: the domain accepts no mail.
    return records.some((record) => record.exchange && record.exchange !== '.');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code !== 'ENOTFOUND' && code !== 'ENODATA';
  }
}

// Cloudflare Turnstile. Enforced only when TURNSTILE_SECRET_KEY is set, so the
// form keeps working before the keys are configured. Fails closed otherwise:
// a missing, rejected or unverifiable token blocks the submission.
async function passesCaptcha(token: string, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token || token.length > 2048) return false;
  try {
    const params = new URLSearchParams({ secret, response: token });
    if (ip !== 'unknown') params.set('remoteip', ip);
    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      { method: 'POST', body: params, signal: AbortSignal.timeout(5000) }
    );
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

function field(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

// Keeps user input from breaking out of a single header line.
function singleLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
}

function badRequest(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  try {
    if (!isSameOrigin(request)) {
      return badRequest('Forbidden.', 403);
    }

    const declaredLength = Number(request.headers.get('content-length') ?? 0);
    if (declaredLength > MAX_BODY_BYTES) {
      return badRequest('Request is too large.', 413);
    }
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return badRequest('Request is too large.', 413);
    }

    let parsed: Record<string, unknown>;
    try {
      const json = JSON.parse(raw);
      if (!json || typeof json !== 'object' || Array.isArray(json)) {
        return badRequest('Invalid request.');
      }
      parsed = json;
    } catch {
      return badRequest('Invalid request.');
    }

    const body: ContactMessage = {
      name: singleLine(field(parsed.name)),
      email: field(parsed.email),
      company: singleLine(field(parsed.company)) || undefined,
      budget: singleLine(field(parsed.budget)) || undefined,
      message: field(parsed.message),
    };

    if (!body.name || !body.email || !body.message) {
      return badRequest('Name, email, and message are required.');
    }

    if (
      body.name.length > MAX_LENGTH.name ||
      body.email.length > MAX_LENGTH.email ||
      (body.company?.length ?? 0) > MAX_LENGTH.company ||
      (body.budget?.length ?? 0) > MAX_LENGTH.budget
    ) {
      return badRequest('One of the fields is too long.');
    }
    if (body.message.length > MAX_LENGTH.message) {
      return badRequest(
        `Message is too long (max ${MAX_LENGTH.message} characters).`
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return badRequest('Invalid email address.');
    }

    if (!(await passesCaptcha(field(parsed.turnstileToken), clientIp(request)))) {
      return badRequest('Verification failed. Please try again.', 403);
    }

    // We send a confirmation to this address, so refuse ones that are
    // obviously fake or cannot receive mail.
    const emailDomain = body.email.slice(body.email.lastIndexOf('@') + 1).toLowerCase();
    if (isBlockedDomain(emailDomain) || !(await canReceiveMail(emailDomain))) {
      return badRequest('Please use a real email address so I can reply.');
    }

    if (isRateLimited(clientIp(request))) {
      return badRequest('Too many messages. Please try again later.', 429);
    }

    // Email to me (notification)
    await resend.emails.send({
      from: `Code With Seb <${SENDER}>`,
      to: INBOX,
      replyTo: body.email,
      ...notificationMail(body),
    });

    // Confirmation email to the sender
    await resend.emails.send({
      from: `Seb from Code With Seb <${SENDER}>`,
      to: body.email,
      replyTo: INBOX,
      ...confirmationMail(body),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json(
      { error: 'Failed to send message. Please try again.' },
      { status: 500 }
    );
  }
}

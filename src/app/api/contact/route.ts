import { Resend } from 'resend';
import { NextResponse } from 'next/server';
import { resolveMx } from 'dns/promises';

const resend = new Resend(process.env.RESEND_API_KEY);

interface ContactFormData {
  name: string;
  email: string;
  company?: string;
  budget?: string;
  message: string;
}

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

    const body: ContactFormData = {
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
      from: 'Code With Seb <contact@codewithseb.com>',
      to: 'hello@codewithseb.com',
      replyTo: body.email,
      subject: `New contact: ${body.name}${body.company ? ` (${body.company})` : ''}`,
      html: buildNotificationEmail(body),
    });

    // Confirmation email to the sender
    await resend.emails.send({
      from: 'Sebastian from Code With Seb <contact@codewithseb.com>',
      to: body.email,
      subject: "Got your message — I'll be in touch soon",
      html: buildConfirmationEmail(body.name),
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

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildNotificationEmail(body: ContactFormData): string {
  return `
    <h2>New Contact Form Submission</h2>
    <table style="border-collapse: collapse; width: 100%; max-width: 600px;">
      <tr>
        <td style="padding: 8px 12px; font-weight: bold; border-bottom: 1px solid #eee;">Name</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${escapeHtml(body.name)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 12px; font-weight: bold; border-bottom: 1px solid #eee;">Email</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee;"><a href="mailto:${escapeHtml(body.email)}">${escapeHtml(body.email)}</a></td>
      </tr>
      ${body.company ? `
      <tr>
        <td style="padding: 8px 12px; font-weight: bold; border-bottom: 1px solid #eee;">Company</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${escapeHtml(body.company)}</td>
      </tr>` : ''}
      ${body.budget ? `
      <tr>
        <td style="padding: 8px 12px; font-weight: bold; border-bottom: 1px solid #eee;">Budget</td>
        <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${escapeHtml(body.budget)}</td>
      </tr>` : ''}
    </table>
    <h3 style="margin-top: 24px;">Message</h3>
    <p style="white-space: pre-wrap; background: #f5f5f5; padding: 16px; border-radius: 8px;">${escapeHtml(body.message)}</p>
  `;
}

function buildConfirmationEmail(name: string): string {
  const firstName = escapeHtml(name.split(' ')[0]);

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #050505; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #050505;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; width: 100%;">

          <!-- Header -->
          <tr>
            <td style="padding: 32px 40px; border-bottom: 2px solid #ff3d00;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px;">Code With Seb</span>
                  </td>
                  <td align="right">
                    <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #ff3d00; font-weight: 600;">Message Received</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 48px 40px 32px;">
              <h1 style="margin: 0 0 8px; font-size: 32px; font-weight: 800; color: #ffffff; letter-spacing: -1px; line-height: 1.1;">
                Hey ${firstName}<span style="color: #ff3d00;">.</span>
              </h1>
              <p style="margin: 0; font-size: 15px; color: #666666; line-height: 1.6;">
                Thanks for reaching out.
              </p>
            </td>
          </tr>

          <!-- Message Body -->
          <tr>
            <td style="padding: 0 40px 40px;">
              <p style="margin: 0 0 20px; font-size: 15px; color: #b0b0b0; line-height: 1.8;">
                I got your message and I&rsquo;ll get back to you within <strong style="color: #ffffff;">24 hours</strong> &mdash; usually much faster.
              </p>
              <p style="margin: 0 0 20px; font-size: 15px; color: #b0b0b0; line-height: 1.8;">
                In the meantime, if you want to add anything or share project details, just reply to this email directly.
              </p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding: 0 40px;">
              <div style="height: 1px; background: linear-gradient(to right, #ff3d00, #ff3d0000);"></div>
            </td>
          </tr>

          <!-- What Happens Next -->
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 20px; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #ff3d00; font-weight: 600;">
                What happens next
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding: 12px 0; vertical-align: top; width: 32px;">
                    <span style="display: inline-block; width: 24px; height: 24px; background: #111111; border: 1px solid #222222; border-radius: 4px; text-align: center; line-height: 24px; font-size: 12px; color: #ff3d00; font-weight: 700;">1</span>
                  </td>
                  <td style="padding: 12px 0 12px 12px;">
                    <p style="margin: 0; font-size: 14px; color: #ffffff; font-weight: 600;">I review your message</p>
                    <p style="margin: 4px 0 0; font-size: 13px; color: #666666;">Understanding your project, goals, and timeline.</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; vertical-align: top; width: 32px;">
                    <span style="display: inline-block; width: 24px; height: 24px; background: #111111; border: 1px solid #222222; border-radius: 4px; text-align: center; line-height: 24px; font-size: 12px; color: #ff3d00; font-weight: 700;">2</span>
                  </td>
                  <td style="padding: 12px 0 12px 12px;">
                    <p style="margin: 0; font-size: 14px; color: #ffffff; font-weight: 600;">We jump on a quick call</p>
                    <p style="margin: 4px 0 0; font-size: 13px; color: #666666;">15-30 min discovery call to align on scope and approach.</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; vertical-align: top; width: 32px;">
                    <span style="display: inline-block; width: 24px; height: 24px; background: #111111; border: 1px solid #222222; border-radius: 4px; text-align: center; line-height: 24px; font-size: 12px; color: #ff3d00; font-weight: 700;">3</span>
                  </td>
                  <td style="padding: 12px 0 12px 12px;">
                    <p style="margin: 0; font-size: 14px; color: #ffffff; font-weight: 600;">I send a proposal</p>
                    <p style="margin: 4px 0 0; font-size: 13px; color: #666666;">Clear scope, timeline, and pricing. No surprises.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding: 0 40px;">
              <div style="height: 1px; background: linear-gradient(to right, #ff3d0000, #ff3d00, #ff3d0000);"></div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 32px 40px;">
              <p style="margin: 0 0 20px; font-size: 14px; color: #ffffff; font-weight: 600;">
                Talk soon, Seb &#x1F44A;
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-right: 16px;">
                    <a href="https://www.codewithseb.com" style="font-size: 12px; color: #ff3d00; text-decoration: none;">codewithseb.com</a>
                  </td>
                  <td style="padding-right: 16px; color: #333333;">|</td>
                  <td style="padding-right: 16px;">
                    <a href="https://github.com/sevastijan" style="font-size: 12px; color: #666666; text-decoration: none;">GitHub</a>
                  </td>
                  <td style="padding-right: 16px; color: #333333;">|</td>
                  <td style="padding-right: 16px;">
                    <a href="https://www.linkedin.com/in/sebastiansleczka/" style="font-size: 12px; color: #666666; text-decoration: none;">LinkedIn</a>
                  </td>
                  <td style="padding-right: 16px; color: #333333;">|</td>
                  <td>
                    <a href="https://www.youtube.com/@CodeWithSeb" style="font-size: 12px; color: #666666; text-decoration: none;">YouTube</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Bottom Bar -->
          <tr>
            <td style="padding: 0;">
              <div style="height: 3px; background: linear-gradient(to right, #ff3d00, #8b5cf6, #00ff88);"></div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

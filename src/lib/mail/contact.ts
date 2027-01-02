import { siteUrl } from '../site';
import { COLOR, DISPLAY, TEXT, escapeHtml, mailButton, mailLayout } from './layout';

/** What a visitor sends with the contact form. */
export interface ContactMessage {
  name: string;
  email: string;
  company?: string;
  budget?: string;
  message: string;
}

/** The parts of an e-mail that depend on the message. */
export interface Mail {
  subject: string;
  html: string;
  /** The same content for mail programs without HTML. */
  text: string;
}

/** Only letters, because anyone can type a link into the name and have it sent to a stranger. */
const FIRST_NAME = /^\p{L}[\p{L}'’-]{0,29}$/u;

const heading = (text: string, size: number) =>
  `<h1 style="margin:0;font:700 ${size}px/0.95 ${DISPLAY};letter-spacing:-0.045em;color:${COLOR.ink};overflow-wrap:anywhere;">${text}</h1>`;

const paragraph = (text: string) =>
  `<p style="margin:20px 0 0;font:400 19px/1.45 ${TEXT};color:${COLOR.ink};">${text}</p>`;

/** The answer that the sender of the form gets at once. */
export function confirmationMail({ name }: ContactMessage): Mail {
  const first = name.split(' ')[0];
  const title = FIRST_NAME.test(first) ? `Got it, ${first}.` : 'Got it.';
  const promise =
    'I read every message myself. You will hear from me within 24 hours, with a straight answer on whether I can help.';
  const more = 'Forgot something? Just reply to this e-mail.';

  return {
    subject: 'Got it. You will hear from me within 24 hours.',
    html: mailLayout({
      preview: 'I read every message myself.',
      rows: `
          <tr>
            <td><img src="${siteUrl}/mail/hero.jpg" width="600" alt="" style="display:block;width:100%;height:auto;border:0;"></td>
          </tr>
          <tr>
            <td class="pad" style="padding:30px 40px 52px;">
              ${heading(escapeHtml(title), 64)}
              ${paragraph(promise)}
              ${paragraph(more)}
              <p style="margin:28px 0 34px;font:700 19px/1.45 ${TEXT};color:${COLOR.ink};">Seb</p>
              ${mailButton('Read the blog', `${siteUrl}/blog`)}
            </td>
          </tr>`,
    }),
    text: [title, promise, more, 'Seb', `${siteUrl}/blog`].join('\n\n'),
  };
}

/** The message from the form, for the owner of the site. */
export function notificationMail({ name, email, company, budget, message }: ContactMessage): Mail {
  const facts = Object.entries({ 'E-mail': email, Company: company, Budget: budget }).filter(
    (fact): fact is [string, string] => Boolean(fact[1]),
  );
  const cell = `padding:12px 0;border-top:1px solid #08080a2e;font:400 17px/1.4 ${TEXT};vertical-align:top;`;

  return {
    subject: `New message: ${name}${company ? ` (${company})` : ''}`,
    html: mailLayout({
      preview: escapeHtml(message.slice(0, 120)),
      rows: `
          <tr>
            <td class="pad" style="padding:44px 40px 52px;">
              ${heading(escapeHtml(name), 52)}
              <p style="margin:26px 0 30px;padding:22px 24px;background:${COLOR.paper};font:400 19px/1.5 ${TEXT};color:${COLOR.ink};white-space:pre-wrap;overflow-wrap:anywhere;">${escapeHtml(message)}</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:34px;">
                ${facts
                  .map(
                    ([label, value]) => `
                <tr>
                  <td width="110" style="${cell}color:${COLOR.graphite};">${label}</td>
                  <td style="${cell}font-weight:700;color:${COLOR.ink};overflow-wrap:anywhere;">${escapeHtml(value)}</td>
                </tr>`,
                  )
                  .join('')}
              </table>
              ${mailButton('Reply', `mailto:${encodeURIComponent(email)}`)}
            </td>
          </tr>`,
    }),
    text: [name, message, ...facts.map((fact) => fact.join(': '))].join('\n\n'),
  };
}

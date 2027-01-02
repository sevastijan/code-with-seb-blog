import { siteUrl } from '../site';

/** Colours of the site, written out because mail programs do not know CSS variables. */
export const COLOR = { steel: '#dcdde1', ink: '#08080a', paper: '#f4f5f8', graphite: '#3f414a' };

/** Fonts for the largest heading and for everything else, each with what a mail program has by default. */
export const DISPLAY = `'Stack Sans Notch', 'Helvetica Neue', Helvetica, Arial, sans-serif`;
export const TEXT = `'Stack Sans Text', 'Helvetica Neue', Helvetica, Arial, sans-serif`;

/** Makes text from the form safe to put into HTML. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** A black button, drawn as a table cell so that Outlook shows it too. */
export function mailButton(label: string, href: string): string {
  return `
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
  <tr>
    <td bgcolor="${COLOR.ink}" style="background:${COLOR.ink};">
      <a href="${href}" style="display:inline-block;padding:18px 26px;font:700 18px/1 ${TEXT};color:${COLOR.paper};text-decoration:none;">${label}&nbsp;&nbsp;&nbsp;&gt;</a>
    </td>
  </tr>
</table>`;
}

interface MailParts {
  /** First words in the list of messages. */
  preview: string;
  /** Rows of the table below the black bar. */
  rows: string;
}

/** Frame of every e-mail: the black bar with the mark, the content on grey and the address of the site. */
export function mailLayout({ preview, rows }: MailParts): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light only">
  <style>
    @font-face { font-family: 'Stack Sans Notch'; font-weight: 400 700; src: url('${siteUrl}/fonts/stack-sans-notch-latin.woff2') format('woff2'); }
    @font-face { font-family: 'Stack Sans Text'; font-weight: 300 700; src: url('${siteUrl}/fonts/stack-sans-text-latin.woff2') format('woff2'); }
    :root { color-scheme: light only; }
    @media (max-width: 520px) {
      .pad { padding-left: 22px !important; padding-right: 22px !important; }
      h1 { font-size: 50px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:${COLOR.steel};">
  <div style="display:none;max-height:0;overflow:hidden;">${preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLOR.steel}" style="background:${COLOR.steel};">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
          <tr>
            <td class="pad" bgcolor="${COLOR.ink}" style="background:${COLOR.ink};padding:16px 40px;">
              <a href="${siteUrl}"><img src="${siteUrl}/mail/mark.png" width="18" height="31" alt="Code With Seb" style="display:block;border:0;color:${COLOR.paper};"></a>
            </td>
          </tr>
          ${rows}
          <tr>
            <td class="pad" style="padding:0 40px 44px;">
              <p style="margin:0;padding-top:20px;border-top:3px solid ${COLOR.ink};font:400 16px/1.5 ${TEXT};color:${COLOR.graphite};">
                <a href="${siteUrl}" style="color:${COLOR.graphite};">codewithseb.com</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

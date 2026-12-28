/** The only file that knows how the old system writes things down. */

const ZONE = 'Europe/Warsaw';
const STATUS = { 1: 'open', 2: 'paid', 9: 'cancelled' };
const STATUS_CODE = Object.fromEntries(Object.entries(STATUS).map(([code, name]) => [name, code]));
const NAME_BYTES = 20;

/** Says which field could not be translated, and what was in it. */
export class TranslationError extends Error {
  constructor(field, value) {
    super(`${field}: cannot translate ${JSON.stringify(value)}`);
    this.field = field;
  }
}

function match(field, value, pattern) {
  const found = pattern.exec(value);
  if (!found) throw new TranslationError(field, value);
  return found;
}

/** "1.234,50" and "1.234,50-" become cents. */
export function parseAmount(value) {
  const [, whole, cents, minus] = match('amount', value, /^(\d{1,3}(?:\.\d{3})*),(\d{2})(-?)$/);
  const total = Number(whole.replaceAll('.', '')) * 100 + Number(cents);
  return minus && total ? -total : total;
}

/** "03.04.2026" is the third of April. The old system writes "no date" as zeros. */
export function parseDate(value) {
  if (value === '00.00.0000') return null;
  const [, day, month, year] = match('dueDate', value, /^(\d{2})\.(\d{2})\.(\d{4})$/);
  try {
    return Temporal.PlainDate.from({ year: Number(year), month: Number(month), day: Number(day) }, { overflow: 'reject' });
  } catch {
    throw new TranslationError('dueDate', value);
  }
}

/** Local time without a zone. An hour that happens twice or never is refused. */
export function parseTimestamp(value) {
  const [, y, mo, d, h, mi, s] = match('updatedAt', value, /^(\d{4})(\d{2})(\d{2}) (\d{2})(\d{2})(\d{2})$/);
  try {
    return Temporal.PlainDateTime.from(`${y}-${mo}-${d}T${h}:${mi}:${s}`).toZonedDateTime(ZONE, { disambiguation: 'reject' }).toInstant();
  } catch {
    throw new TranslationError('updatedAt', value);
  }
}

export function parseStatus(value) {
  if (!Object.hasOwn(STATUS, value)) throw new TranslationError('status', value);
  return STATUS[value];
}

const decoder = new TextDecoder('windows-1250');
const byteOf = new Map(Array.from({ length: 256 }, (_, byte) => [decoder.decode(Uint8Array.of(byte)), byte]));

/** Turns text into windows-1250 and refuses what the old system cannot store. */
export function encodeName(value) {
  // A separator would move every later field, and a space at the end would not come back.
  if (/[;\r\n]|\s$/.test(value)) throw new TranslationError('name', value);
  const bytes = [...value.normalize('NFC')].map((letter) => {
    if (!byteOf.has(letter)) throw new TranslationError('name', value);
    return byteOf.get(letter);
  });
  if (bytes.length > NAME_BYTES) throw new TranslationError('name', value);
  return Uint8Array.from(bytes);
}

/** One line of the export file, as bytes, becomes an invoice of our own model. */
export function toInvoice(line) {
  const fields = decoder.decode(line).split(';');
  if (fields.length !== 6) throw new TranslationError('line', fields.join(';'));
  const [id, name, amount, dueDate, status, updatedAt] = fields;
  return {
    id: match('id', id, /^\d{10}$/)[0],
    customerName: name.trimEnd(),
    amountCents: parseAmount(amount),
    dueDate: parseDate(dueDate),
    status: parseStatus(status),
    updatedAt: parseTimestamp(updatedAt),
  };
}

const two = (number) => String(number).padStart(2, '0');

/** Our invoice becomes a line for the old system. */
export function toLine(invoice) {
  const cents = Math.abs(invoice.amountCents);
  const whole = String(Math.trunc(cents / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  const { dueDate } = invoice;
  const local = invoice.updatedAt.toZonedDateTimeISO(ZONE);
  const rest = [
    '',
    `${whole},${two(cents % 100)}${invoice.amountCents < 0 ? '-' : ''}`,
    dueDate ? `${two(dueDate.day)}.${two(dueDate.month)}.${dueDate.year}` : '00.00.0000',
    STATUS_CODE[invoice.status],
    `${local.year}${two(local.month)}${two(local.day)} ${two(local.hour)}${two(local.minute)}${two(local.second)}`,
  ].join(';');
  return Buffer.concat([Buffer.from(`${invoice.id};`), encodeName(invoice.customerName), Buffer.from(rest)]);
}

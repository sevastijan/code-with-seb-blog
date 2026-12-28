/** Sends random invoices to the old format and back. Also times the translation. */
import assert from 'node:assert/strict';
import { toInvoice, toLine, TranslationError } from './translator.mjs';

const RUNS = 100_000;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const integer = (max) => Math.floor(Math.random() * max);
const NAMES = ['Anna Nowak', 'Łukasz Żółć', 'José Peña', 'Nguyễn Văn', 'Müller & Söhne', 'O\u2019Brien', 'Zofia Brzęczyszczykiewicz', 'Kowalski; Syn', 'Smith '];

const random = () => ({
  id: String(integer(1e10)).padStart(10, '0'),
  customerName: pick(NAMES),
  amountCents: integer(2e8) - 1e8,
  dueDate: Math.random() < 0.1 ? null : Temporal.PlainDate.from('2020-01-01').add({ days: integer(4000) }),
  status: pick(['open', 'paid', 'cancelled']),
  updatedAt: Temporal.Instant.fromEpochMilliseconds((1_577_836_800 + integer(3.4e8)) * 1000),
});
const plain = (invoice) => JSON.parse(JSON.stringify(invoice));

const outcomes = {};
const count = (what) => { outcomes[what] = (outcomes[what] ?? 0) + 1; };
for (let i = 0; i < RUNS; i++) {
  const invoice = random();
  try {
    assert.deepEqual(plain(toInvoice(toLine(invoice))), plain(invoice));
    count('same after the round trip');
  } catch (error) {
    const detail = error instanceof TranslationError && error.field !== 'name' ? invoice.updatedAt.toZonedDateTimeISO('Europe/Warsaw').toPlainDate().toString().slice(5, 7) : invoice.customerName;
    count(`${error instanceof TranslationError ? `refused ${error.field}` : 'changed'}: ${detail}`);
  }
}
console.log(outcomes);

const line = toLine({ ...random(), customerName: 'Anna Nowak' });
const start = performance.now();
for (let i = 0; i < RUNS; i++) toInvoice(line);
console.log(`${((performance.now() - start) / RUNS * 1000).toFixed(1)} microseconds for one line`);

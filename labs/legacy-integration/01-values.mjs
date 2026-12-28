/** What usual JavaScript makes of values from an old system, without an error. */
import { encodeName, parseAmount, parseDate, parseStatus, parseTimestamp } from './translator.mjs';

process.env.TZ = 'UTC';
const attempt = (work) => { try { return String(work()); } catch (error) { return `refused (${error.message})`; } };
const show = (rows) => rows.forEach((row) => console.log(row.join('\t')));

show([['value', 'usual code', 'result', 'translator']]);
show([
  ['1.234,50', "parseFloat(v)", attempt(() => parseFloat('1.234,50')), attempt(() => parseAmount('1.234,50'))],
  ['1.234,50', "parseFloat(v.replace(',', '.'))", attempt(() => parseFloat('1.234,50'.replace(',', '.'))), attempt(() => parseAmount('1.234,50'))],
  ['12,00-', "parseFloat(v.replace(',', '.'))", attempt(() => parseFloat('12,00-'.replace(',', '.'))), attempt(() => parseAmount('12,00-'))],
  ['03.04.2026', 'new Date(v)', attempt(() => new Date('03.04.2026').toISOString()), attempt(() => parseDate('03.04.2026'))],
  ['25.04.2026', 'new Date(v)', attempt(() => new Date('25.04.2026')), attempt(() => parseDate('25.04.2026'))],
  ['00.00.0000', 'new Date(v)', attempt(() => new Date('00.00.0000')), attempt(() => parseDate('00.00.0000'))],
  ['31.02.2026', 'new Date(y, m - 1, d)', attempt(() => new Date(2026, 1, 31).toISOString()), attempt(() => parseDate('31.02.2026'))],
  ['20260704 120000', 'new Date(y, m - 1, d, h) on a UTC server', attempt(() => new Date(2026, 6, 4, 12).toISOString()), attempt(() => parseTimestamp('20260704 120000'))],
  ['20261025 023000', 'the hour that happens twice', attempt(() => new Date(2026, 9, 25, 2, 30).toISOString()), attempt(() => parseTimestamp('20261025 023000'))],
  ['7', "{1: 'open', 2: 'paid', 9: 'cancelled'}[v] ?? 'open'", attempt(() => ({ 1: 'open', 2: 'paid', 9: 'cancelled' })['7'] ?? 'open'), attempt(() => parseStatus('7'))],
  ['0000004711', 'Number(v)', attempt(() => Number('0000004711')), 'kept as text'],
  ['Łódź as windows-1250', "buffer.toString('utf8')", attempt(() => Buffer.from(encodeName('Łódź')).toString('utf8')), attempt(() => new TextDecoder('windows-1250').decode(encodeName('Łódź')))],
  ['Łódź as windows-1250', "buffer.toString('latin1')", attempt(() => Buffer.from(encodeName('Łódź')).toString('latin1')), attempt(() => new TextDecoder('windows-1250').decode(encodeName('Łódź')))],
  ['Nguyễn', "Buffer.from(v, 'latin1')", attempt(() => new TextDecoder('windows-1250').decode(Buffer.from('Nguyễn', 'latin1'))), attempt(() => encodeName('Nguyễn'))],
]);

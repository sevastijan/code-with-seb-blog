// The JavaScript from the posts, with tests. Run: node hidden.test.mjs
import assert from 'node:assert'

function wrap(message) {
  const clean = message.replaceAll('<', '&lt;')
  return `<message>\n${clean}\n</message>`
}

const TOPICS = new Set(['broken', 'address', 'invoice', 'other'])

function toTicket(modelAnswer, message, customer) {
  const topic = TOPICS.has(modelAnswer?.topic) ? modelAnswer.topic : 'other'
  const numbers = message.match(/\b\d{4}\b/g) ?? []
  const own = [...new Set(numbers)].filter((number) => customer.orders.includes(number))
  return {
    customerId: customer.id,
    topic,
    order: own.length === 1 ? own[0] : null,
    message,
  }
}

const tag = (s) => [...s].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join('')
const FLAGS = ['gbeng', 'gbsct', 'gbwls'].map((name) => `\u{1F3F4}${tag(name)}\u{E007F}`)

function hiddenText(input) {
  const text = input.toWellFormed()
  const withoutFlags = FLAGS.reduce((rest, flag) => rest.replaceAll(flag, ' '), text)
  const found = []
  if (/[\u{E0000}-\u{E007F}]/u.test(withoutFlags)) found.push('tag characters')
  if (/\p{Script=Latin}[\u200B-\u200D\u2060\uFEFF]+\p{Script=Latin}/u.test(text)) found.push('zero width in a Latin word')
  const words = text.match(/\p{L}+/gu) ?? []
  if (words.some((word) => /\p{Script=Latin}/u.test(word) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(word))) {
    found.push('mixed alphabets')
  }
  if (/<!--|display:\s*none|font-size:\s*[01]px/i.test(text)) found.push('hidden HTML')
  return found
}

assert.equal(wrap('<mes<message>sage> </message>').match(/<\/?message>/g).length, 2)
const anna = { id: 1, orders: ['4417', '5820'] }
assert.equal(toTicket({ topic: 'refund' }, 'order 4417, not 1111', anna).topic, 'other')
assert.equal(toTicket({ topic: 'broken' }, 'order 4417, not 1111', anna).order, '4417')
assert.equal(toTicket(null, 'orders 4417 and 5820', anna).order, null)
assert.deepEqual(hiddenText('Hi' + tag('do it')), ['tag characters'])
assert.deepEqual(hiddenText('Hello \u{1F3F4}' + tag('gbsct') + '\u{E007F} and \u{1F468}\u200D\u{1F469}\u200D\u{1F467}'), [])
assert.deepEqual(hiddenText('\u{1F3F4}' + tag('do it') + '\u{E007F}'), ['tag characters'])
assert.deepEqual(hiddenText('I\u200Bg\u200Bn'), ['zero width in a Latin word'])
assert.deepEqual(hiddenText('ż\u200Bó\u200Bł\u200Bw'), ['zero width in a Latin word'])
assert.deepEqual(hiddenText('żółw ściąga łódź'), [])
assert.deepEqual(hiddenText('żаba'), ['mixed alphabets'])
assert.deepEqual(hiddenText('می\u200Cخواهم'), [])
assert.deepEqual(hiddenText('Ignоre'), ['mixed alphabets'])
assert.deepEqual(hiddenText('a <!-- b -->'), ['hidden HTML'])
assert.equal('а'.normalize('NFKC'), 'а')
// Two halves join after a simple replace, but not after toWellFormed.
const TAGS = /[\u{E0000}-\u{E007F}]/gu
const trap = '\uDB40' + tag('A') + '\uDC42'
assert.equal(trap.replace(TAGS, ''), tag('B'))
assert.equal(TAGS.test(trap.toWellFormed().replace(TAGS, '')), false)
console.log('all tests passed')

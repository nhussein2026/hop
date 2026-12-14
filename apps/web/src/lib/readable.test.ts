import assert from 'node:assert/strict'
import test from 'node:test'
import { inline, readable } from './readable.ts'

const text = (line: { text: string }[]) => line.map((run) => run.text).join('')

test('blank lines separate paragraphs, and a paragraph keeps its line breaks', () => {
  const blocks = readable('Study group moved to Room 101.\nBring the slides.\n\n\nAsk Örnek Hoca about week 6.')
  assert.equal(blocks.length, 2)
  assert.equal(blocks[0]!.kind, 'paragraph')
  assert.deepEqual(blocks[0]!.kind === 'paragraph' && blocks[0]!.lines.map(text), ['Study group moved to Room 101.', 'Bring the slides.'])
  assert.deepEqual(blocks[1]!.kind === 'paragraph' && blocks[1]!.lines.map(text), ['Ask Örnek Hoca about week 6.'])
})

test('lines starting with -, * or • are one bullet list, and 1. starts a numbered one', () => {
  const blocks = readable('Packing:\n- CV.pdf\n* Notebook\n• Pen\n3. Print it\n4. Sign it')
  assert.deepEqual(blocks.map((b) => b.kind), ['paragraph', 'bullets', 'numbered'])
  assert.deepEqual(blocks[1]!.kind === 'bullets' && blocks[1]!.items.map(text), ['CV.pdf', 'Notebook', 'Pen'])
  assert.equal(blocks[2]!.kind === 'numbered' && blocks[2]!.start, 3)
  assert.deepEqual(blocks[2]!.kind === 'numbered' && blocks[2]!.items.map(text), ['Print it', 'Sign it'])
})

test('a line that only looks like a list stays text', () => {
  assert.deepEqual(readable('**Bold start** of a line\n-5 degrees\n2026. A good year').map((b) => b.kind), ['paragraph'])
})

test('Windows line endings read the same', () => {
  assert.deepEqual(readable('one\r\ntwo\r\n\r\nthree'), readable('one\ntwo\n\nthree'))
})

test('a URL becomes a link, leaving the full stop or a bracket it did not open outside', () => {
  assert.deepEqual(inline('See https://example.com/a?b=1.'), [{ text: 'See ' }, { text: 'https://example.com/a?b=1', href: 'https://example.com/a?b=1' }, { text: '.' }])
  assert.deepEqual(inline('(https://example.com/wiki/Room_(101))'), [{ text: '(' }, { text: 'https://example.com/wiki/Room_(101)', href: 'https://example.com/wiki/Room_(101)' }, { text: ')' }])
})

test('only http and https become links', () => {
  // A link written in the text can't run script or open a local file.
  assert.ok(inline('javascript:alert(1) file:///etc/passwd ftp://example.com').every((run) => !run.href))
})

test('**bold** is bold, and a link inside it stays bold', () => {
  assert.deepEqual(inline('Due **Friday** at noon'), [{ text: 'Due ' }, { text: 'Friday', bold: true }, { text: ' at noon' }])
  assert.deepEqual(inline('**Form: https://example.com/form**'), [{ text: 'Form: ', bold: true }, { text: 'https://example.com/form', href: 'https://example.com/form', bold: true }])
  assert.deepEqual(inline('2 ** 3 and ** not bold**'), [{ text: '2 ** 3 and ** not bold**' }])
})

test('right-to-left text passes through untouched, for dir="auto" to place', () => {
  const blocks = readable('مرحبا بالعالم\nHello from Room 101')
  assert.deepEqual(blocks[0]!.kind === 'paragraph' && blocks[0]!.lines.map(text), ['مرحبا بالعالم', 'Hello from Room 101'])
})

test('empty text has no blocks', () => {
  assert.deepEqual(readable(''), [])
  assert.deepEqual(readable('\n  \n'), [])
})

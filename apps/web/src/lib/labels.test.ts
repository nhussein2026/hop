import assert from 'node:assert/strict'
import test from 'node:test'
import { EVENT_TYPES } from '@hop/domain'
import { EVENT_TYPE_OPTIONS, eventTypeDefault } from './labels.ts'

/** What a browser's select submits for a default value: the matching option, else the first one. */
const submitted = (options: [string, string][], value: string) => (options.find(([option]) => option === value) ?? options[0]!)[0]

test('opening an event of any type and saving it keeps its type', () => {
  for (const type of EVENT_TYPES) {
    assert.equal(submitted(EVENT_TYPE_OPTIONS, eventTypeDefault({ type })), type, `a ${type} event saved as something else`)
  }
  assert.deepEqual(EVENT_TYPE_OPTIONS.map(([type]) => type).sort(), [...EVENT_TYPES].sort())
})

test('a new event starts as a plain event', () => {
  assert.equal(eventTypeDefault(null), 'other')
  assert.equal(eventTypeDefault(undefined), 'other')
  assert.equal(EVENT_TYPE_OPTIONS.find(([type]) => type === 'other')?.[1], 'Event')
})

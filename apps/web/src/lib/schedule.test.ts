import test from 'node:test'
import assert from 'node:assert/strict'
import { occurrences, slotMinutes, slotOn } from './schedule.ts'

// 2026-11-23 and 2026-11-30 are Mondays.
test('a slot recurs on its weekday, inside its dates', () => {
  const volunteering = [
    { day: 1, start: '18:00', end: '19:30', until: '2026-11-29' },
    { day: 1, start: '20:00', end: '21:00', from: '2026-11-30' },
  ]
  assert.deepEqual(occurrences(volunteering, '2026-11-23', '2026-12-07').map((o) => `${o.date} ${o.start}`), ['2026-11-23 18:00', '2026-11-30 20:00', '2026-12-07 20:00'])
  assert.equal(slotOn(volunteering[0]!, '2026-11-29'), false)
})

test('two slots on one day come out in time order, and skipped dates are left out', () => {
  const slots = [{ day: 1, start: '20:00', end: '21:00' }, { day: 1, start: '18:00', end: '19:30' }, { day: 3, start: '09:00', end: '12:50' }]
  assert.deepEqual(occurrences(slots, '2026-11-23', '2026-11-29').map((o) => `${o.date} ${o.start}`), ['2026-11-23 18:00', '2026-11-23 20:00', '2026-11-25 09:00'])
  assert.deepEqual(occurrences(slots, '2026-11-23', '2026-11-29', ['2026-11-23']).map((o) => o.date), ['2026-11-25'])
  assert.deepEqual(occurrences([], '2026-11-23', '2026-11-29'), [])
})

test('a slot’s length in minutes, midnight included', () => {
  assert.equal(slotMinutes({ start: '09:00', end: '11:30' }), 150)
  assert.equal(slotMinutes({ start: '22:30', end: '24:00' }), 90)
})

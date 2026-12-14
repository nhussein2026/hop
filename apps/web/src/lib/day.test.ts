import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimezone } from './dates.ts'
import { dayBlocks, dayRows, isTrackHabit, timetableLanes } from './day.ts'
import type { DayBlock } from './day.ts'
import type { Event, Habit, HopData, Task } from './types.ts'

setTimezone('UTC')

const stamp = '2026-10-01T00:00:00.000Z'

function empty(): HopData {
  return {
    settings: { languageTrack: { goalId: 'tr' } } as HopData['settings'], goals: [], tasks: [], taskCompletions: [], habits: [], completions: [], events: [], opportunities: [], projects: [], skills: [],
    evidence: [], weeklyReviews: [], monthlyReviews: [], milestones: [], contacts: [], interactions: [], resumes: [], reflections: [],
    terms: [], courses: [], keyDates: [], pins: [], uniLinks: [], resources: [], ideas: [], finds: [], books: [],
    practiceActivities: [], practiceSessions: [], practiceTests: [], languageChecks: [], practiceTotals: { minutes: { listening: 0, reading: 0, writing: 0, speaking: 0, words: 0 }, days: 0 }, accounts: [],
    wallets: [], moneyEntries: [], moneyRates: [], incomeSources: [], bills: [], spendCategories: [], pots: [], potMoves: [], offsite: { configured: false },
  }
}

const habit = (fields: Partial<Habit>) => ({ id: 'h', name: 'Habit', frequency: 'daily', targetPerWeek: 7, goalId: null, days: [0, 1, 2, 3, 4, 5, 6], minutes: 30, unit: 'minutes', target: 30, minimum: null, slots: [], active: true, createdAt: stamp, updatedAt: stamp, ...fields }) as Habit
const block = (start: string, end: string, title = start): DayBlock => ({ kind: 'habit', key: title, start, end, title, habit: habit({}) })

// 2026-11-04 is a Wednesday.
test('everything timed on a day comes in time order: timed habits, repeating work and repeating events', () => {
  const data = empty()
  data.habits = [
    habit({ id: 'language', name: 'Language practice', goalId: 'tr', slots: [{ day: 3, start: '20:00', end: '21:30' }] }),
    habit({ id: 'reading', name: 'Morning reading', slots: [{ day: 3, start: '07:00', end: '07:30' }] }),
    habit({ id: 'untimed', name: 'Poem of the week' }),
  ]
  data.tasks = [{ id: 'v', title: 'Acme shift', description: null, status: 'todo', priority: 'medium', areaId: null, goalId: null, projectId: null, opportunityId: null, courseId: null, assessmentId: null,
    scheduledDate: null, dueDate: null, estimatedMinutes: null, repeat: [{ day: 3, start: '09:00', end: '13:00' }], completedAt: null, createdAt: stamp, updatedAt: stamp } as Task]
  data.events = [{ id: 'k', title: 'Study group', description: null, type: 'meeting', date: '2026-10-01', startTime: null, endTime: null, goalId: null, projectId: null, opportunityId: null,
    repeat: [{ day: 3, start: '18:00', end: '19:00' }], skips: [], createdAt: stamp, updatedAt: stamp } as Event]

  const blocks = dayBlocks(data, '2026-11-04', '2026-11-04')
  assert.deepEqual(blocks.map((b) => `${b.start} ${b.title}`), ['07:00 Morning reading', '09:00 Acme shift', '18:00 Study group', '20:00 Language practice'])
  assert.equal(isTrackHabit(data.habits[0]!, data), true)
  assert.equal(dayBlocks(data, '2026-11-05', '2026-11-05').length, 0)
})

test('overlapping blocks share a row and a gap of 30 minutes or more is free time', () => {
  const rows = dayRows([block('18:00', '19:45', 'Language practice'), block('18:30', '19:30', 'Study group'), block('20:00', '20:30', 'Fundamentals'), block('22:00', '24:00', 'Late shift')])
  assert.deepEqual(rows.map((r) => (r.kind === 'free' ? `free ${r.start}–${r.end} ${r.minutes}` : r.blocks.map((b) => b.title).join('+'))), [
    'Language practice+Study group', 'Fundamentals', 'free 20:30–22:00 90', 'Late shift',
  ])
  // A 15-minute gap is not worth calling free.
  assert.equal(dayRows([block('10:45', '11:30'), block('11:45', '13:00')]).filter((r) => r.kind === 'free').length, 0)
})

test('on a timetable, overlapping blocks share their width; the rest take the whole column', () => {
  const lanes = timetableLanes([block('18:00', '19:45', 'Language practice'), block('18:30', '19:30', 'Study group'), block('20:00', '20:30', 'Fundamentals'), block('20:00', '20:00', 'Call')])
  assert.deepEqual(lanes.map((l) => `${l.block.title} ${l.lane}/${l.lanes}`), ['Language practice 0/2', 'Study group 1/2', 'Fundamentals 0/2', 'Call 1/2'])
  assert.deepEqual(timetableLanes([block('09:00', '10:00')]).map((l) => l.lanes), [1])
})

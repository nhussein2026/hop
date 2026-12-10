import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimezone } from './dates.ts'
import { calendarCellOrder, eventOccurrences, goalHealth, habitAmount, habitDue, habitFacts, habitKept, habitMinutes, habitState, habitWeek, monthEnd, targetOn, taskRestore, workBetween, workFacts, workView, zeroLastTime, monthFacts, nextForGoal, reviewMonth, todayPlan, weekFacts } from './rules.ts'
import type { AgendaItem } from './rules.ts'
import type { Goal, Habit, HabitCompletion, HopData, Task } from './types.ts'

setTimezone('UTC')

const stamp = '2026-01-01T00:00:00.000Z'

function empty(): HopData {
  return {
    settings: {} as HopData['settings'], goals: [], tasks: [], taskCompletions: [], habits: [], completions: [], events: [], opportunities: [], projects: [], skills: [],
    evidence: [], weeklyReviews: [], monthlyReviews: [], milestones: [], contacts: [], interactions: [], resumes: [], reflections: [],
    terms: [], courses: [], keyDates: [], pins: [], uniLinks: [], resources: [], ideas: [], finds: [], books: [],
    practiceActivities: [], practiceSessions: [], practiceTests: [], languageChecks: [], practiceTotals: { minutes: { listening: 0, reading: 0, writing: 0, speaking: 0, words: 0 }, days: 0 }, accounts: [],
    wallets: [], moneyEntries: [], moneyRates: [], incomeSources: [], bills: [], spendCategories: [], pots: [], potMoves: [], offsite: { configured: false },
  }
}

const goal = (fields: Partial<Goal>): Goal => ({
  id: 'g', name: 'Goal', why: null, areaId: null, area: null, status: 'active', priority: 'medium', startDate: null, targetDate: null, successCriteria: null,
  progress: 0, completedAt: null, createdAt: stamp, updatedAt: stamp, archivedAt: null, criteria: [], history: [], ...fields,
})

const task = (fields: Partial<Task>): Task => ({
  id: 't', title: 'Task', description: null, status: 'completed', priority: 'medium', areaId: null, goalId: null, projectId: null, opportunityId: null,
  courseId: null, assessmentId: null, scheduledDate: null, dueDate: null, estimatedMinutes: null, repeat: null, completedAt: null, createdAt: stamp, updatedAt: stamp, ...fields,
})

test('monthEnd handles short months and leap years', () => {
  assert.equal(monthEnd('2026-10-01'), '2026-10-31')
  assert.equal(monthEnd('2026-02-01'), '2026-02-28')
  assert.equal(monthEnd('2028-02-01'), '2028-02-29')
})

test('reviewMonth offers last month during the first week until it is reviewed', () => {
  assert.equal(reviewMonth([], '2026-10-03'), '2026-09-01')
  assert.equal(reviewMonth([], '2026-10-07'), '2026-09-01')
  assert.equal(reviewMonth([], '2026-10-08'), '2026-10-01')
  assert.equal(reviewMonth([{ monthStart: '2026-09-01', status: 'completed' }], '2026-10-03'), '2026-10-01')
  assert.equal(reviewMonth([{ monthStart: '2026-09-01', status: 'draft' }], '2026-10-03'), '2026-09-01')
  assert.equal(reviewMonth([], '2027-01-02'), '2026-12-01')
})

test('monthFacts counts meaningful days once, however much happened that day', () => {
  const data = empty()
  const habit = { id: 'h', name: 'Study', frequency: 'daily', targetPerWeek: 7, goalId: null, days: [0, 1, 2, 3, 4, 5, 6], minutes: 30, unit: 'minutes', target: 30, minimum: null, slots: [], skippable: false, active: true, createdAt: stamp, updatedAt: stamp } as Habit
  data.habits = [habit]
  data.tasks = [
    task({ id: 'a', completedAt: '2026-09-03T10:00:00.000Z' }),
    task({ id: 'b', completedAt: '2026-09-03T15:00:00.000Z' }),
    task({ id: 'c', completedAt: '2026-08-31T10:00:00.000Z' }),
  ]
  data.completions = [{ id: 'c1', habitId: 'h', date: '2026-09-03', amount: null, skipped: false, reason: null, completedAt: stamp }, { id: 'c2', habitId: 'h', date: '2026-09-10', amount: null, skipped: false, reason: null, completedAt: stamp }]

  const facts = monthFacts(data, '2026-09-01', '2026-10-03')
  assert.equal(facts.tasks, 2)
  assert.equal(facts.meaningfulDays, 2)
  assert.equal(facts.habitsPct, 7)
})

test('monthFacts reports goal movement and areas with no activity', () => {
  const data = empty()
  data.goals = [
    goal({ id: 'career', name: 'Get a role', area: 'Career', progress: 50, history: [{ date: '2026-08-20', progress: 25 }, { date: '2026-09-15', progress: 50 }] }),
    goal({ id: 'health', name: 'Run 10k', area: 'Health', progress: 0 }),
    goal({ id: 'old', name: 'Archived', area: 'Finances', status: 'archived' }),
  ]
  data.tasks = [task({ goalId: 'career', completedAt: '2026-09-05T09:00:00.000Z' })]

  const facts = monthFacts(data, '2026-09-01', '2026-10-03')
  assert.deepEqual(facts.goals, [{ name: 'Get a role', from: 25, to: 50 }, { name: 'Run 10k', from: 0, to: 0 }])
  assert.deepEqual(facts.neglectedAreas, ['Health'])
})

test('habitWeek ignores days before the habit existed and counts today once it is done', () => {
  const habit = { id: 'h', name: 'Study', frequency: 'daily', targetPerWeek: 7, goalId: null, days: [0, 1, 2, 3, 4, 5, 6], minutes: 30, unit: 'minutes', target: 30, minimum: null, slots: [], skippable: false, active: true, createdAt: '2026-10-09T09:00:00.000Z', updatedAt: stamp } as Habit

  const fresh = habitWeek(habit, [], '2026-10-09')
  assert.equal(fresh.scheduled, 0)
  assert.equal(fresh.days.filter((d) => d.due).length, 1)

  const doneToday = habitWeek(habit, [{ id: 'c1', habitId: 'h', date: '2026-10-09', amount: null, skipped: false, reason: null, completedAt: stamp }], '2026-10-09')
  assert.equal(doneToday.rate, 100)

  const twoDaysIn = habitWeek(habit, [{ id: 'c1', habitId: 'h', date: '2026-10-09', amount: null, skipped: false, reason: null, completedAt: stamp }], '2026-10-11')
  assert.equal(twoDaysIn.scheduled, 2)
  assert.equal(twoDaysIn.rate, 50)
})

test('habitWeek still counts completions recorded before the habit’s creation date', () => {
  const habit = { id: 'h', name: 'Study', frequency: 'daily', targetPerWeek: 7, goalId: null, days: [0, 1, 2, 3, 4, 5, 6], minutes: 30, unit: 'minutes', target: 30, minimum: null, slots: [], skippable: false, active: true, createdAt: '2026-10-09T09:00:00.000Z', updatedAt: stamp } as Habit
  const week = habitWeek(habit, [{ id: 'c1', habitId: 'h', date: '2026-10-05', amount: null, skipped: false, reason: null, completedAt: stamp }], '2026-10-10')
  assert.equal(week.scheduled, 2)
  assert.equal(week.done, 1)
})

test('the language track’s goal is moved by its daily plan, not only by tasks', () => {
  const g = goal({ id: 'tr', criteria: [{ id: 'c', goalId: 'tr', text: 'Finish A2', note: null, done: false, position: 0, createdAt: stamp, updatedAt: stamp }], updatedAt: '2026-09-01T00:00:00.000Z' })
  const data = empty()
  assert.equal(goalHealth(g, data, '2026-10-19').label, 'No next action')

  data.settings = { languageTrack: { goalId: 'tr' } } as HopData['settings']
  data.practiceActivities = [{ id: 'a', area: 'listening', tier: 'standard', title: 'Podcast', detail: '', minutes: 25, slot: 'commute', days: [1], position: 0, active: true, createdAt: stamp, updatedAt: stamp }]
  // Untouched since September and no practice logged: quiet.
  assert.equal(goalHealth(g, data, '2026-10-19').label, 'Quiet for 48 days')

  data.practiceSessions = [{ id: 's', date: '2026-10-18', area: 'listening', minutes: 25, activityId: 'a', note: '', createdAt: stamp }]
  assert.equal(goalHealth(g, data, '2026-10-19').label, 'On track')
})

test('nextForGoal picks the goal’s highest-priority open task, then the earliest planned, then the oldest', () => {
  const tasks = [
    task({ id: 'done', goalId: 'g', status: 'completed', priority: 'high' }),
    task({ id: 'other-goal', goalId: 'x', status: 'todo', priority: 'high' }),
    task({ id: 'old', goalId: 'g', status: 'todo', priority: 'medium', createdAt: '2026-09-01T00:00:00.000Z' }),
    task({ id: 'new', goalId: 'g', status: 'todo', priority: 'medium', createdAt: '2026-10-01T00:00:00.000Z' }),
    task({ id: 'planned', goalId: 'g', status: 'in_progress', priority: 'medium', scheduledDate: '2026-10-25', createdAt: '2026-10-10T00:00:00.000Z' }),
    task({ id: 'high', goalId: 'g', status: 'todo', priority: 'high', createdAt: '2026-10-15T00:00:00.000Z' }),
  ]
  const order: string[] = []
  for (let skipped: string[] = []; order.length < 4; skipped = [...skipped, order.at(-1)!]) order.push(nextForGoal('g', tasks, skipped).next!.id)
  assert.deepEqual(order, ['high', 'planned', 'old', 'new'])
  assert.equal(nextForGoal('g', tasks).open, 4)
  // Once every task has been skipped, it starts again from the top.
  assert.equal(nextForGoal('g', tasks, order).next?.id, 'high')
  assert.equal(nextForGoal('x', tasks.slice(0, 1)).next, undefined)
})

test('undated tasks stay out of Today’s plan', () => {
  const tasks = [task({ id: 'undated', status: 'todo', priority: 'high', goalId: 'g' }), task({ id: 'today', status: 'todo', scheduledDate: '2026-10-22' })]
  assert.deepEqual(todayPlan(tasks, '2026-10-22').all.map((t) => t.id), ['today'])
})

const reading = (fields: Partial<Habit> = {}) => ({ id: 'r', name: 'Read 10 pages', frequency: 'daily', targetPerWeek: 7, goalId: null, days: [0, 1, 2, 3, 4, 5, 6], minutes: 20, unit: 'pages', target: 10, minimum: 2, slots: [], skippable: false, active: true, createdAt: '2026-10-01T09:00:00.000Z', updatedAt: stamp, ...fields }) as Habit
const logged = (date: string, amount: number | null): HabitCompletion => ({ id: `c-${date}`, habitId: 'r', date, amount, skipped: false, reason: null, completedAt: stamp })
const skippedOn = (date: string, reason: string | null = null): HabitCompletion => ({ id: `c-${date}`, habitId: 'r', date, amount: null, skipped: true, reason, completedAt: stamp })

test('a day is done at the target, kept at the minimum, and anything less still shows', () => {
  const h = reading()
  assert.equal(habitState(h, [logged('2026-10-20', 12)], '2026-10-20'), 'done')
  assert.equal(habitState(h, [logged('2026-10-20', null)], '2026-10-20'), 'done')
  assert.equal(habitState(h, [logged('2026-10-20', 5)], '2026-10-20'), 'minimum')
  assert.equal(habitState(h, [logged('2026-10-20', 1)], '2026-10-20'), 'some')
  assert.equal(habitState(h, [], '2026-10-20'), 'none')
  // With no minimum, anything below the target is only "some".
  assert.equal(habitState(reading({ minimum: null }), [logged('2026-10-20', 5)], '2026-10-20'), 'some')
})

test('consistency counts kept days, minimum days among them, and a habit with no finished day is new', () => {
  const h = reading()
  const week = habitWeek(h, [logged('2026-10-18', 10), logged('2026-10-19', 3), logged('2026-10-20', 1)], '2026-10-21')
  assert.deepEqual([week.done, week.minimum, week.scheduled], [2, 1, 20])
  assert.deepEqual(week.days.slice(-4).map((d) => d.state), ['done', 'minimum', 'some', 'none'])
  assert.equal(habitWeek(reading({ createdAt: '2026-10-21T08:00:00.000Z' }), [], '2026-10-21').scheduled, 0)
})

test('never zero twice: today warns only after a scheduled day with nothing logged', () => {
  const weekdays = reading({ days: [1, 2, 3, 4, 5] })
  // Monday 19 Oct: nothing on Friday 16 Oct, the last scheduled day (the weekend doesn't count).
  assert.equal(zeroLastTime(weekdays, [], '2026-10-19'), true)
  assert.equal(zeroLastTime(weekdays, [logged('2026-10-16', 1)], '2026-10-19'), false)
  // Something logged today clears it; a brand-new habit has no "last time".
  assert.equal(zeroLastTime(weekdays, [logged('2026-10-19', 1)], '2026-10-19'), false)
  assert.equal(zeroLastTime(reading({ createdAt: '2026-10-19T08:00:00.000Z' }), [], '2026-10-19'), false)
})

/* ---- Skipping a habit ---- */
// 2026-10-19 is a Monday.
const gym = (fields: Partial<Habit> = {}) => reading({ name: 'Gym', unit: 'minutes', target: 60, minimum: 15, minutes: 60, days: [1, 3, 5], skippable: true, ...fields })

test('a skipped day is neither kept nor missed, and has nothing logged', () => {
  const h = gym()
  assert.equal(habitState(h, [skippedOn('2026-10-19', 'Closed')], '2026-10-19'), 'skipped')
  assert.equal(habitAmount(h, [skippedOn('2026-10-19')], '2026-10-19'), 0)
  assert.equal(habitKept(h, [skippedOn('2026-10-19')], '2026-10-19'), false)
})

test('a skipped day leaves the habit’s percentage instead of lowering it', () => {
  const h = gym({ createdAt: '2026-10-12T08:00:00.000Z' })
  // Mon 12, Wed 14, Fri 16, Mon 19 and Wed 21 have happened by Thursday 22 Oct.
  const completions = [logged('2026-10-12', 60), logged('2026-10-14', 60), skippedOn('2026-10-16'), logged('2026-10-19', 60)]
  const week = habitWeek(h, completions, '2026-10-22')
  assert.deepEqual([week.done, week.scheduled, week.skipped, week.rate], [3, 4, 1, 75])
  assert.equal(week.days.find((d) => d.date === '2026-10-16')?.state, 'skipped')
})

test('never zero twice passes over skipped days: a skip neither warns nor hides a zero before it', () => {
  const h = gym({ createdAt: '2026-10-05T08:00:00.000Z' })
  // Monday 19 Oct: Friday 16 was skipped, so Wednesday 14 decides.
  assert.equal(zeroLastTime(h, [skippedOn('2026-10-16'), logged('2026-10-14', 60)], '2026-10-19'), false)
  assert.equal(zeroLastTime(h, [skippedOn('2026-10-16')], '2026-10-19'), true)
  // Skipping today clears the warning for today.
  assert.equal(zeroLastTime(h, [skippedOn('2026-10-19')], '2026-10-19'), false)
})

test('reviews show a skippable habit’s days done, skipped and missed, and skips in a row', () => {
  const data = empty()
  const walk = reading({ id: 'w', name: 'Evening walk', unit: 'minutes', target: 20, minimum: null, minutes: 20, days: [0, 1, 2, 3, 4, 5, 6] })
  data.habits = [gym({ createdAt: '2026-10-05T08:00:00.000Z' }), walk]
  // Week of Mon 19 Oct: done Monday, skipped Wednesday and Friday; reviewed on Sunday 25.
  data.completions = [logged('2026-10-19', 60), skippedOn('2026-10-21', 'Ill'), skippedOn('2026-10-23')]
  const facts = weekFacts(data, '2026-10-19', '2026-10-25')
  // Only the habit that can be skipped is listed; the walk, never skipped, isn't.
  assert.deepEqual(facts.habits, [{ title: 'Gym', done: 1, skipped: 2, missed: 0, inARow: 2 }])

  // A skip just before the week counts toward the run: Friday 16, then Monday 19.
  const across = habitFacts({ habits: [gym({ createdAt: '2026-10-05T08:00:00.000Z' })], completions: [skippedOn('2026-10-16'), skippedOn('2026-10-19'), logged('2026-10-21', 60)] }, '2026-10-19', '2026-10-25', '2026-10-25')
  assert.deepEqual(across, [{ title: 'Gym', done: 1, skipped: 1, missed: 1, inARow: 2 }])

  // A habit that can't be skipped shows only if it was skipped anyway (before "Can be skipped" was turned off).
  assert.deepEqual(habitFacts({ habits: [gym({ skippable: false })], completions: [] }, '2026-10-19', '2026-10-25', '2026-10-25'), [])
})

test('a skipped day is not a check-in and adds no learning time', () => {
  const data = empty()
  data.habits = [gym({ createdAt: '2026-09-01T08:00:00.000Z' })]
  data.completions = [skippedOn('2026-09-07')]
  const facts = monthFacts(data, '2026-09-01', '2026-10-03')
  assert.equal(facts.meaningfulDays, 0)
  assert.equal(facts.learningMin, 0)
  assert.deepEqual(facts.habits?.[0]?.skipped, 1)
})

test('learning minutes follow what was done', () => {
  assert.equal(habitMinutes(reading(), { amount: 5 }), 10)
  assert.equal(habitMinutes(reading(), { amount: null }), 20)
  assert.equal(habitMinutes(reading({ unit: 'minutes', target: 30, minutes: 30 }), { amount: 17 }), 17)
})

/* ---- Week plan ---- */
// 2026-11-23 and 2026-11-30 are Mondays; 2026-11-28 a Saturday.
test('a timed habit is due on the days of its times, within their dates, and is as long as that day’s times', () => {
  const volunteering = reading({
    unit: 'minutes', target: 45, minimum: 15, days: [1, 6],
    slots: [
      { day: 1, start: '18:00', end: '19:30', until: '2026-11-29' },
      { day: 1, start: '20:00', end: '20:45', from: '2026-11-30' },
      { day: 6, start: '10:00', end: '12:00' },
    ],
  })
  assert.equal(habitDue(volunteering, '2026-11-23'), true)
  assert.equal(habitDue(volunteering, '2026-11-24'), false)
  assert.deepEqual([targetOn(volunteering, '2026-11-23'), targetOn(volunteering, '2026-11-30'), targetOn(volunteering, '2026-11-28')], [90, 45, 120])
  // A tick without an amount is that day's whole length.
  assert.equal(habitState(volunteering, [{ id: 'c', habitId: 'r', date: '2026-11-28', amount: 60, skipped: false, reason: null, completedAt: stamp }], '2026-11-28'), 'minimum')
  assert.equal(habitMinutes(volunteering, { amount: null, date: '2026-11-28' }), 120)
  // Counted in pages, a timed habit keeps its one target.
  assert.equal(targetOn(reading({ slots: [{ day: 1, start: '21:00', end: '21:30' }] }), '2026-11-23'), 10)
})

const work = (fields: Partial<Task>): Task => task({ id: 'v', title: 'Acme shift', status: 'todo', createdAt: '2026-11-01T08:00:00.000Z', repeat: [{ day: 1, start: '09:00', end: '13:00' }, { day: 3, start: '09:00', end: '12:50' }], ...fields })

test('repeating work has one occurrence per time, ticked, skipped, missed or still open, from the day it was made', () => {
  const data = { tasks: [work({})], taskCompletions: [
    { id: 'a', taskId: 'v', date: '2026-11-02', skipped: false, completedAt: stamp },
    { id: 'b', taskId: 'v', date: '2026-11-04', skipped: true, completedAt: stamp },
  ] }
  const list = workBetween(data, '2026-10-26', '2026-11-11', '2026-11-10')
  assert.deepEqual(list.map((o) => `${o.date} ${o.start} ${o.state}`), ['2026-11-02 09:00 done', '2026-11-04 09:00 skipped', '2026-11-09 09:00 missed', '2026-11-11 09:00 open'])
  assert.deepEqual(workFacts(data, '2026-11-02', '2026-11-15', '2026-11-10'), [{ title: 'Acme shift', done: 1, skipped: 1, missed: 1 }])

  // Completing the series stops it; an ordinary task never has occurrences.
  assert.equal(workBetween({ tasks: [work({ status: 'completed', completedAt: '2026-11-04T18:00:00.000Z' })], taskCompletions: [] }, '2026-11-01', '2026-11-30', '2026-11-30').length, 2)
  assert.equal(workBetween({ tasks: [task({ status: 'todo' })], taskCompletions: [] }, '2026-11-01', '2026-11-30', '2026-11-30').length, 0)
  // Slots with an end date stop then (a second job that ends in December).
  assert.equal(workBetween({ tasks: [work({ repeat: [{ day: 5, start: '17:00', end: '19:00', until: '2026-12-15' }] })], taskCompletions: [] }, '2027-01-01', '2027-01-31', '2027-01-01').length, 0)
})

test('a repeating task seen from a day shows that occurrence, its week and the next one after it', () => {
  // Mon 2 Nov done, Wed 4 Nov skipped; today is Mon 9 Nov. Weeks start on Monday.
  const completions = [
    { id: 'a', taskId: 'v', date: '2026-11-02', skipped: false, completedAt: stamp },
    { id: 'b', taskId: 'v', date: '2026-11-04', skipped: true, completedAt: stamp },
  ]
  const twoShifts = work({ repeat: [{ day: 1, start: '09:00', end: '12:00' }, { day: 1, start: '14:00', end: '17:00' }, { day: 3, start: '09:00', end: '12:50' }] })

  const past = workView({ taskCompletions: completions }, twoShifts, '2026-11-02', '2026-11-09', 1)
  assert.deepEqual(past.day, { date: '2026-11-02', times: ['09:00–12:00', '14:00–17:00'], state: 'done' })
  assert.deepEqual(past.week, { total: 2, done: 1, skipped: 1 })
  assert.deepEqual(past.next, { date: '2026-11-04', times: ['09:00–12:50'], state: 'skipped' })

  const today = workView({ taskCompletions: completions }, twoShifts, '2026-11-09', '2026-11-09', 1)
  assert.equal(today.day?.state, 'open')
  assert.deepEqual(today.week, { total: 2, done: 0, skipped: 0 })
  assert.equal(today.next?.date, '2026-11-11')
})

test('a repeating task opened from a list is seen from today: its next open day, this week', () => {
  const completions = [{ id: 'a', taskId: 'v', date: '2026-11-09', skipped: false, completedAt: stamp }]
  const view = workView({ taskCompletions: completions }, work({}), null, '2026-11-09', 1)
  assert.equal(view.day, null)
  // Today's shift is done already, so the next one is Wednesday's.
  assert.equal(view.next?.date, '2026-11-11')
  assert.deepEqual(view.week, { total: 2, done: 1, skipped: 0 })
  // A finished series has no next day.
  assert.equal(workView({ taskCompletions: [] }, work({ status: 'completed', completedAt: '2026-11-04T18:00:00.000Z' }), null, '2026-11-09', 1).next, null)
})

test('a repeating event has its own time on each day and skips the dates it was skipped', () => {
  const studyGroup = { id: 'k', title: 'Study group', description: null, type: 'meeting', date: '2026-11-01', startTime: null, endTime: null, goalId: null, projectId: null, opportunityId: null,
    repeat: [{ day: 2, start: '18:00', end: '19:00' }, { day: 6, start: '10:00', end: '11:00' }], skips: ['2026-11-07'], createdAt: stamp, updatedAt: stamp } as HopData['events'][number]
  assert.deepEqual(eventOccurrences(studyGroup, '2026-11-02', '2026-11-15').map((o) => `${o.date} ${o.start}`), ['2026-11-03 18:00', '2026-11-10 18:00', '2026-11-14 10:00'])
  const once = { ...studyGroup, repeat: null, skips: [], date: '2026-11-05', startTime: '10:00', endTime: '11:00' }
  assert.deepEqual(eventOccurrences(once, '2026-11-01', '2026-11-30').map((o) => `${o.date} ${o.start}–${o.end}`), ['2026-11-05 10:00–11:00'])
})

test('a calendar cell shows what matters before routine, each group in time order', () => {
  const event = (title: string, time: string | null, type: string, extra: object = {}) =>
    ({ kind: 'event', type: ['other', 'meeting', 'personal'].includes(type) ? 'event' : type, date: '2026-11-28', time, end: null, title, ref: { type, repeat: null, opportunityId: null, ...extra } }) as unknown as AgendaItem
  const item = (kind: AgendaItem['kind'], title: string, time: string | null = null) => ({ kind, type: kind, date: '2026-11-28', time, title, ref: {} }) as unknown as AgendaItem
  const weekly = [{ day: 6, start: '08:00', end: '08:30' }]

  // As agendaItems gives them: timed first, by time, then the untimed.
  const day = [
    event('Breakfast', '08:00', 'personal', { repeat: weekly }),
    event('Team sync', '09:00', 'meeting'),
    item('class', 'Weekend course at City Arts', '10:00'),
    item('work', 'Acme shift', '12:00'),
    event('Study group', '13:00', 'meeting', { repeat: weekly }),
    event('Coffee with Alex Kim', '15:00', 'personal'),
    event('Interview with Globex', '16:00', 'interview'),
    event('Call about the Acme role', '18:00', 'meeting', { opportunityId: 'o1' }),
    event('Weekly review', '20:00', 'review'),
    item('deadline', 'Globex application deadline'),
    item('assessment', 'Weekend course: Final piece'),
    event('Course sign-up closes', null, 'deadline'),
    item('task', 'Update CV.pdf'),
    item('milestone', 'Halfway to the reading goal'),
    item('renewal', 'Music app renews'),
  ]
  const before = day.map((entry) => entry.title)

  assert.deepEqual(calendarCellOrder(day).map((entry) => entry.title), [
    'Interview with Globex', 'Call about the Acme role', 'Globex application deadline', 'Weekend course: Final piece', 'Course sign-up closes',
    'Update CV.pdf', 'Halfway to the reading goal', 'Music app renews',
    'Team sync', 'Weekend course at City Arts', 'Study group', 'Coffee with Alex Kim', 'Weekly review',
    'Breakfast', 'Acme shift',
  ])
  // The day panel keeps time order: the list it was given is left alone.
  assert.deepEqual(day.map((entry) => entry.title), before)
})

test('undoing a delete brings a repeating task back with its times, its fields and its days from today', () => {
  const series = work({ description: 'Shift notes', priority: 'high', goalId: 'g', estimatedMinutes: 30, status: 'in_progress' })
  const days = [
    { id: 'a', taskId: 'v', date: '2026-11-02', skipped: false, completedAt: stamp },
    { id: 'b', taskId: 'v', date: '2026-11-09', skipped: false, completedAt: stamp },
    { id: 'c', taskId: 'v', date: '2026-11-11', skipped: true, completedAt: stamp },
    { id: 'd', taskId: 'other', date: '2026-11-09', skipped: false, completedAt: stamp },
  ]
  const restore = taskRestore(series, days, '2026-11-09')

  assert.deepEqual(restore.fields.repeat, series.repeat)
  assert.equal(restore.status, 'in_progress')
  // Days before today would sit before the new task's creation day, where nothing shows them.
  assert.deepEqual(restore.occurrences, [{ date: '2026-11-09', skipped: false }, { date: '2026-11-11', skipped: true }])
  // Every field of a task comes back except the ones the server sets.
  const serverSet = ['id', 'status', 'completedAt', 'createdAt', 'updatedAt']
  assert.deepEqual(Object.keys(restore.fields).sort(), Object.keys(series).filter((key) => !serverSet.includes(key)).sort())

  // A one-off task has no days to put back.
  assert.deepEqual(taskRestore(task({ id: 'v', status: 'completed' }), days, '2026-11-09').occurrences, [])
})

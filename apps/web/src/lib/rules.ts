// Hop's rules as pure functions: (data, today, settings) → what to show.
// Raw facts are stored; health, follow-ups, overdue and progress are derived here.
import * as D from './dates.ts'
import { minutesOn, occurrences, slotOn } from './schedule.ts'
import { GOAL_AREAS } from '@hop/domain'
import type { Account, Book, Course, Event, Goal, Habit, HabitCompletion, HabitFacts, HopData, KeyDate, MonthFacts, MonthlyReview, Opportunity, OpportunityStage, Task, TaskCompletion, WeekFacts, WorkFacts } from './types.ts'
import { classesBetween, dueTime, eligibility, isPending, isExam, satInClass, taking, unsubmitted, upcoming, whenWord } from './uni.ts'
import { AGENDA_META, BOOK_STATUS_LABEL, FIND_KINDS, FIND_STATUS_LABEL, IDEA_STAGE_LABEL, RESOURCE_KINDS } from './labels.ts'
import { LOAN_NOTICE_DAYS, loanState, openLoan } from './books.ts'
import { money, nextRenewal, renewingSoon } from './accounts.ts'
import { billsDue, formatMoney, monthOf, monthSummary } from './money.ts'
import { PROOF_LABEL, proofLevel } from './skills.ts'
import { offsiteAttention } from './offsite.ts'

/* ---- Opportunities ------------------------------------------------------- */
export const STAGES: OpportunityStage[] = ['saved', 'interested', 'preparing', 'applied', 'screening', 'interview', 'assessment', 'final', 'offer']
const TERMINAL: OpportunityStage[] = ['accepted', 'declined', 'rejected', 'withdrawn', 'expired']
export const STAGE_LABEL: Record<OpportunityStage, string> = {
  saved: 'Saved', interested: 'Interested', preparing: 'Preparing', applied: 'Applied', screening: 'Screening',
  interview: 'Interview', assessment: 'Assessment', final: 'Final round', offer: 'Offer',
  accepted: 'Accepted', declined: 'Declined', rejected: 'Rejected', withdrawn: 'Withdrawn', expired: 'Expired',
}
const WAITING: OpportunityStage[] = ['applied', 'screening', 'assessment', 'final']

export const rank = (stage: OpportunityStage) => STAGES.indexOf(stage)
export const isClosed = (o: Pick<Opportunity, 'stage'>) => TERMINAL.includes(o.stage)
export const orgOf = (o: Pick<Opportunity, 'organization' | 'title'>) => o.organization || o.title

type NextEvent = { date: string; time: string | null; label: string }

export function nextEvent(o: Opportunity): NextEvent | null {
  return o.nextEventDate ? { date: o.nextEventDate, time: o.nextEventTime, label: o.nextEventLabel || 'Next step' } : null
}

export function lastActivity(o: Opportunity): string | null {
  const dates = o.activities.map((activity) => D.ymdOf(activity.at)).sort()
  return dates.pop() ?? o.appliedDate ?? null
}

/** Follow-up rule: an open application in a waiting stage, quiet for N days, with nothing scheduled. */
export function followUp(o: Opportunity, today: string, days: number) {
  if (isClosed(o) || !WAITING.includes(o.stage)) return null
  const next = nextEvent(o)
  if (next && next.date >= today) return null
  const last = lastActivity(o)
  if (!last) return null
  const idle = D.diffDays(today, last)
  if (idle < days) return null
  return { idle, overdueBy: idle - days, dueOn: D.addDays(last, days) }
}

type Tone = '' | 'primary' | 'success' | 'warning' | 'danger' | 'info'
type OppHealth = { key: 'closed' | 'attention' | 'upcoming' | 'waiting' | 'active'; label: string; tone: Tone }

export function oppHealth(o: Opportunity, today: string, days: number): OppHealth {
  if (isClosed(o)) return { key: 'closed', label: 'Closed', tone: '' }
  if (o.stage === 'offer') return { key: 'attention', label: 'Respond to offer', tone: 'danger' }
  const notApplied = rank(o.stage) < rank('applied')
  if (notApplied && o.deadline) {
    const n = D.diffDays(o.deadline, today)
    if (n < 0) return { key: 'attention', label: 'Deadline passed', tone: 'danger' }
    if (n <= 2) return { key: 'attention', label: n === 0 ? 'Closes today' : n === 1 ? 'Closes tomorrow' : `Closes in ${n} days`, tone: 'warning' }
  }
  if (followUp(o, today, days)) return { key: 'attention', label: 'Follow-up due', tone: 'warning' }
  const next = nextEvent(o)
  if (next && next.date >= today && D.diffDays(next.date, today) <= 7) {
    const rel = D.relative(next.date, today)
    const when = rel === 'Today' || rel === 'Tomorrow' ? rel.toLowerCase() : rel
    return { key: 'upcoming', label: `${next.label} ${when}`, tone: 'info' }
  }
  if (WAITING.includes(o.stage) || o.stage === 'interview') return { key: 'waiting', label: 'Waiting on them', tone: '' }
  return { key: 'active', label: 'In your hands', tone: 'primary' }
}

/* ---- Goals ------------------------------------------------------------------ */
/** Progress is explainable: the share of success criteria met. */
/** Success criteria typed one per line. List markers are dropped and long lines are cut to fit. */
export function criteriaLines(text: string): string[] {
  return text.split('\n').map((line) => line.trim().replace(/^[-*•]\s*/, '').trim().slice(0, 160)).filter(Boolean)
}

export function goalProgress(g: Pick<Goal, 'criteria'>) {
  const total = g.criteria.length
  const done = g.criteria.filter((criterion) => criterion.done).length
  return { pct: total ? Math.round((done / total) * 100) : 0, done, total, measured: total > 0 }
}

/** Progress four weeks ago (or when tracking began), to explain the change since then. */
export function goalBaseline(g: Goal, today: string) {
  const windowStart = D.addDays(today, -28)
  const before = g.history.filter((point) => point.date <= windowStart).at(-1)
  return before ?? g.history[0] ?? null
}

type GoalHealth = { label: string; tone: Tone; icon: string; detail?: string }

/**
 * A goal is moved by its open tasks, or, for the language track's goal, by the daily plan: practice
 * logged in the last two weeks counts as recent activity.
 */
export function goalHealth(g: Goal, s: Pick<HopData, 'tasks' | 'settings' | 'practiceActivities' | 'practiceSessions'>, today: string): GoalHealth {
  if (g.status === 'paused') return { label: 'Paused', tone: '', icon: 'pause' }
  if (g.status === 'achieved') return { label: 'Achieved', tone: 'success', icon: 'check' }
  if (g.status === 'archived' || g.status === 'abandoned') return { label: 'Archived', tone: '', icon: 'archive' }
  if (!g.criteria.length) return { label: 'Not measured', tone: 'warning', icon: 'alert', detail: 'Add a success criterion so progress can be measured.' }
  const planned = s.settings.languageTrack?.goalId === g.id && s.practiceActivities.some((a) => a.active)
  const open = s.tasks.filter((t) => t.goalId === g.id && isOpen(t))
  if (!open.length && !planned) return { label: 'No next action', tone: 'warning', icon: 'alert', detail: 'Add one task that moves this goal.' }
  const idle = D.diffDays(today, D.ymdOf(g.updatedAt))
  const recentDone = s.tasks.some((t) => t.goalId === g.id && t.completedAt && D.diffDays(today, D.ymdOf(t.completedAt)) <= 14)
  const recentPractice = planned && s.practiceSessions.some((p) => D.diffDays(today, p.date) <= 14)
  if (idle > 14 && !recentDone && !recentPractice) return { label: `Quiet for ${idle} days`, tone: 'warning', icon: 'alert' }
  return { label: 'On track', tone: 'success', icon: 'check' }
}

/* ---- Habits ------------------------------------------------------------------ */
/**
 * How far back a day can say whether a habit was done. Completions are loaded for six weeks, and
 * the calendar has always shown four of them.
 */
export const HABIT_HISTORY_DAYS = 27

/** Does the habit happen on this date? A timed habit follows its times and their dates; an untimed one its days. */
export const habitScheduledOn = (h: Pick<Habit, 'days' | 'slots'>, ymd: string) =>
  h.slots.length ? h.slots.some((slot) => slotOn(slot, ymd)) : h.days.includes(D.weekday(ymd))

export const habitDue = (h: Habit, ymd: string) => h.active && habitScheduledOn(h, ymd)

/**
 * A day's target. A timed habit counted in minutes is as long as that day's times (volunteering: 2 h on
 * Saturday, 45 min on a weekday); every other habit has one target.
 */
export function targetOn(h: Pick<Habit, 'unit' | 'target' | 'slots'>, ymd: string) {
  const timed = h.unit === 'minutes' && h.slots.length ? minutesOn(h.slots, ymd) : 0
  return timed || h.target
}

type HabitTarget = Pick<Habit, 'id' | 'target' | 'minimum' | 'unit' | 'slots'>

/** The day's record: ticked, logged or skipped. */
export const habitDay = (h: Pick<Habit, 'id'>, completions: HabitCompletion[], ymd: string) => completions.find((x) => x.habitId === h.id && x.date === ymd)

/**
 * How much was logged on a day. A tick without an amount (one tap, or from before amounts) is the
 * whole target; a skipped day has nothing.
 */
export function habitAmount(h: HabitTarget, completions: HabitCompletion[], ymd: string) {
  const c = habitDay(h, completions, ymd)
  return c && !c.skipped ? c.amount ?? targetOn(h, ymd) : 0
}

/**
 * Done: the target. Minimum: at least the minimum. Some: anything less. None: nothing logged.
 * Skipped: a day it couldn't happen, neither kept nor missed.
 */
export type HabitState = 'done' | 'minimum' | 'some' | 'none' | 'skipped'

export function habitState(h: HabitTarget, completions: HabitCompletion[], ymd: string): HabitState {
  if (habitDay(h, completions, ymd)?.skipped) return 'skipped'
  const amount = habitAmount(h, completions, ymd)
  if (!amount) return 'none'
  if (amount >= targetOn(h, ymd)) return 'done'
  return h.minimum !== null && amount >= h.minimum ? 'minimum' : 'some'
}

/** Kept means the target or at least the minimum. With no minimum set, only the target keeps it. */
export function habitKept(h: HabitTarget, completions: HabitCompletion[], ymd: string) {
  const state = habitState(h, completions, ymd)
  return state === 'done' || state === 'minimum'
}

const UNIT_LABEL: Record<Habit['unit'], [string, string]> = { minutes: ['minute', 'minutes'], pages: ['page', 'pages'], times: ['time', 'times'] }
/** "10 pages", "1 time", "1 h 30 min". */
export const habitUnits = (h: Pick<Habit, 'unit'>, n: number) => (h.unit === 'minutes' ? D.minutes(n) : `${n} ${UNIT_LABEL[h.unit][n === 1 ? 0 : 1]}`)

/**
 * Whether a day counts toward a habit's consistency. Days before the habit existed don't count,
 * unless something was logged on them (imported history), and today only counts once it's kept.
 * A skipped day never counts: it leaves the percentage instead of lowering it.
 */
function habitCounts(h: Habit, completions: HabitCompletion[], ymd: string, today: string) {
  const state = habitState(h, completions, ymd)
  const kept = state === 'done' || state === 'minimum'
  const skipped = state === 'skipped'
  const counts = !skipped && habitScheduledOn(h, ymd) && (kept || (state === 'some' && ymd < today) || (ymd >= D.ymdOf(h.createdAt) && ymd < today))
  return { kept, minimum: state === 'minimum', skipped, counts }
}

/**
 * The last seven days square by square, and consistency over the last four weeks of scheduled
 * days: kept days out of scheduled ones. Missing a day never resets anything. `scheduled` is 0
 * for a habit too new to have a finished day. Skipped days are counted apart and aren't scheduled.
 */
export function habitWeek(h: Habit, completions: HabitCompletion[], today: string) {
  const days = []
  for (let i = 6; i >= 0; i--) {
    const ymd = D.addDays(today, -i)
    const due = habitScheduledOn(h, ymd) && ymd >= D.ymdOf(h.createdAt)
    days.push({ date: ymd, due, state: habitState(h, completions, ymd), isToday: i === 0 })
  }
  let kept = 0
  let minimum = 0
  let scheduled = 0
  let skipped = 0
  for (let i = 0; i < 28; i++) {
    const day = habitCounts(h, completions, D.addDays(today, -i), today)
    if (day.skipped) skipped++
    if (!day.counts) continue
    scheduled++
    if (day.kept) kept++
    if (day.minimum) minimum++
  }
  return { days, rate: scheduled ? Math.round((kept / scheduled) * 100) : 0, done: kept, minimum, scheduled, skipped }
}

/**
 * Never zero twice: a habit due today, with nothing logged yet, whose last scheduled day (in the
 * past two weeks, since it existed) had nothing either. Today is the second chance in a row.
 * Skipped days are passed over: a skip neither raises the warning nor hides a zero before it.
 */
export function zeroLastTime(h: Habit, completions: HabitCompletion[], today: string) {
  if (!habitDue(h, today) || habitState(h, completions, today) !== 'none') return false
  const created = D.ymdOf(h.createdAt)
  for (let i = 1; i <= 14; i++) {
    const ymd = D.addDays(today, -i)
    if (ymd < created) return false
    if (habitScheduledOn(h, ymd) && !habitDay(h, completions, ymd)?.skipped) return !habitAmount(h, completions, ymd)
  }
  return false
}

/**
 * Per habit in a period up to today: days kept, skipped and missed ("Gym: 3 done, 1 skipped, 0
 * missed"), and the longest run of skipped days in a row that reaches into the period, counting
 * skips just before it. Only habits that can be skipped, or were skipped in the period.
 */
export function habitFacts(s: Pick<HopData, 'habits' | 'completions'>, from: string, to: string, today: string): HabitFacts[] {
  const end = to < today ? to : today
  const out: HabitFacts[] = []
  for (const h of s.habits) {
    const facts = { title: h.name, done: 0, skipped: 0, missed: 0, inARow: 0 }
    let run = 0
    // Two weeks back is enough to find the skips just before a weekly habit's first day in the period.
    for (let ymd = D.addDays(from, -14); ymd <= end; ymd = D.addDays(ymd, 1)) {
      if (!habitScheduledOn(h, ymd)) continue
      const day = habitCounts(h, s.completions, ymd, today)
      run = day.skipped ? run + 1 : ymd < today || day.counts ? 0 : run
      if (ymd < from) continue
      if (day.skipped) {
        facts.skipped++
        facts.inARow = Math.max(facts.inARow, run)
      } else if (day.counts) {
        if (day.kept) facts.done++
        else facts.missed++
      }
    }
    if (facts.skipped || (h.skippable && h.active)) out.push(facts)
  }
  return out
}

export function daysLabel(days: number[]) {
  if (days.length === 7) return 'Every day'
  const set = [...days].sort().join(',')
  if (set === '1,2,3,4,5') return 'Weekdays'
  if (set === '1,2,3,4,5,6') return 'Mon to Sat'
  if (set === '0,6') return 'Weekends'
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => D.DAYS[d]).join(', ')
}

/* ---- Tasks ------------------------------------------------------------------- */
const PRIORITY = { high: 0, medium: 1, low: 2 }
export const isOpen = (t: Pick<Task, 'status'>) => t.status !== 'completed' && t.status !== 'cancelled'
/** Overdue is derived from the due date, never stored. */
export const isOverdue = (t: Task, today: string) => isOpen(t) && Boolean(t.dueDate) && t.dueDate! < today

export function sortTasks(list: Task[]) {
  return [...list].sort((a, b) => {
    const p = PRIORITY[a.priority] - PRIORITY[b.priority]
    if (p) return p
    const ad = a.dueDate || a.scheduledDate || '9999'
    const bd = b.dueDate || b.scheduledDate || '9999'
    return ad.localeCompare(bd) || a.title.localeCompare(b.title)
  })
}

/**
 * What to work on in a goal's block of time (a habit linked to the goal): its highest-priority open
 * task, then the one planned earliest, then the oldest. Undated tasks never reach Today's plan, so
 * this is how they show up on a block day. Skipped tasks come last; once all are skipped, the order
 * starts again.
 */
export function nextForGoal(goalId: string, tasks: Task[], skipped: string[] = []) {
  const open = tasks
    .filter((t) => t.goalId === goalId && isOpen(t) && !isRepeating(t))
    .sort((a, b) => PRIORITY[a.priority] - PRIORITY[b.priority] || (a.scheduledDate ?? '9999').localeCompare(b.scheduledDate ?? '9999') || a.createdAt.localeCompare(b.createdAt))
  return { next: open.find((t) => !skipped.includes(t.id)) ?? open[0], open: open.length }
}

/* ---- Repeating work and repeating events ------------------------------------------ */
/**
 * What Undo can put back after a task is deleted, through the same API that made it: every field a
 * new task takes (its weekly times included), its status, and, for repeating work, the days ticked
 * or skipped from today on. The server deletes those days with the task. The task comes back with a
 * new id and today as its creation day, so earlier days are left out: no view shows a series' days
 * from before it was created.
 */
export function taskRestore(task: Task, completions: TaskCompletion[], today: string) {
  const { title, description, priority, areaId, goalId, projectId, opportunityId, courseId, assessmentId, scheduledDate, dueDate, estimatedMinutes, repeat } = task
  return {
    fields: { title, description, priority, areaId, goalId, projectId, opportunityId, courseId, assessmentId, scheduledDate, dueDate, estimatedMinutes, repeat },
    status: task.status,
    occurrences: repeat?.length ? completions.filter((c) => c.taskId === task.id && c.date >= today).map((c) => ({ date: c.date, skipped: c.skipped })) : [],
  }
}

/** Work at set times every week (a part-time job, a second job) is one task with times, ticked per occurrence. */
export const isRepeating = (t: Pick<Task, 'repeat'>) => Boolean(t.repeat?.length)

/** Done or skipped as ticked; an unticked past occurrence is missed history, never overdue; today and later are open. */
export type WorkState = 'done' | 'skipped' | 'missed' | 'open'
export type WorkOccurrence = { task: Task; date: string; start: string; end: string; state: WorkState }

/** The last day a series runs: the day it was completed or cancelled, or no end while it's open. */
function seriesEnd(t: Task) {
  if (t.status === 'completed' && t.completedAt) return D.ymdOf(t.completedAt)
  return t.status === 'cancelled' ? D.ymdOf(t.updatedAt) : null
}

/** Every occurrence of repeating work between two dates (inclusive), from the day each task was made. */
export function workBetween(s: Pick<HopData, 'tasks' | 'taskCompletions'>, from: string, to: string, today: string): WorkOccurrence[] {
  const out: WorkOccurrence[] = []
  for (const t of s.tasks) {
    if (!isRepeating(t)) continue
    const created = D.ymdOf(t.createdAt)
    const ends = seriesEnd(t)
    const first = created > from ? created : from
    const last = ends && ends < to ? ends : to
    if (first > last) continue
    for (const o of occurrences(t.repeat!, first, last)) {
      const c = s.taskCompletions.find((x) => x.taskId === t.id && x.date === o.date)
      out.push({ task: t, date: o.date, start: o.start, end: o.end, state: c ? (c.skipped ? 'skipped' : 'done') : o.date < today ? 'missed' : 'open' })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
}

/** One day of repeating work: all its times that day, ticked or skipped together. */
export type WorkDay = { date: string; times: string[]; state: WorkState }

const workDays = (list: WorkOccurrence[]): WorkDay[] => {
  const days: WorkDay[] = []
  for (const o of list) {
    const day = days.at(-1)
    if (day?.date === o.date) day.times.push(`${o.start}–${o.end}`)
    else days.push({ date: o.date, times: [`${o.start}–${o.end}`], state: o.state })
  }
  return days
}

/**
 * A repeating task seen from one day, for its panel: that day's occurrence, the count for that
 * day's week, and the next day it happens after it. Opened without a day (or on a day it doesn't
 * happen), it's seen from today, and the next day is the first one still open.
 */
export function workView(s: Pick<HopData, 'taskCompletions'>, task: Task, date: string | null, today: string, weekStart: number) {
  const own = (from: string, to: string) => workDays(workBetween({ tasks: [task], taskCompletions: s.taskCompletions }, from, to, today))
  const day = date ? own(date, date)[0] ?? null : null
  const start = D.startOfWeek(day?.date ?? today, weekStart)
  const week = own(start, D.addDays(start, 6))
  // Eight weeks is enough to find the next day of a weekly series that hasn't ended.
  const from = day ? D.addDays(day.date, 1) : today
  const next = own(from, D.addDays(from, 55)).find((d) => day || d.state === 'open') ?? null
  return {
    day,
    week: { total: week.length, done: week.filter((d) => d.state === 'done').length, skipped: week.filter((d) => d.state === 'skipped').length },
    next,
  }
}

/** Per repeating task in a period up to today: occurrences done, skipped and missed ("Acme: 4 of 5 done, 1 skipped"). */
export function workFacts(s: Pick<HopData, 'tasks' | 'taskCompletions'>, from: string, to: string, today: string): WorkFacts[] {
  const byTask = new Map<string, WorkFacts>()
  for (const o of workBetween(s, from, to < today ? to : today, today)) {
    if (o.state === 'open') continue
    const facts = byTask.get(o.task.id) ?? { title: o.task.title, done: 0, skipped: 0, missed: 0 }
    facts[o.state]++
    byTask.set(o.task.id, facts)
  }
  return [...byTask.values()]
}

export type EventOccurrence = { event: Event; date: string; start: string | null; end: string | null }

/** A one-off event on its date, or a repeating event on each of its times from its first day, minus skipped dates. */
export function eventOccurrences(e: Event, from: string, to: string): EventOccurrence[] {
  if (!e.repeat?.length) return e.date >= from && e.date <= to ? [{ event: e, date: e.date, start: e.startTime, end: e.endTime }] : []
  const first = e.date > from ? e.date : from
  return occurrences(e.repeat, first, to, e.skips).map((o) => ({ event: e, date: o.date, start: o.start, end: o.end }))
}

/** Today: Must = high priority, due by tomorrow, or overdue; Should = the rest planned for today or slipped. */
export function todayPlan(tasks: Task[], today: string) {
  const tomorrow = D.addDays(today, 1)
  const candidates = tasks.filter((t) => isOpen(t) && ((t.scheduledDate && t.scheduledDate <= today) || (t.dueDate && t.dueDate <= today)))
  const must = sortTasks(candidates.filter((t) => t.priority === 'high' || (t.dueDate && t.dueDate <= tomorrow)))
  const should = sortTasks(candidates.filter((t) => !must.includes(t)))
  return { must, should, all: [...must, ...should] }
}

/* ---- Needs attention ------------------------------------------------------------- */
export type AttentionItem = { level: 'critical' | 'important' | 'info'; icon: string; title: string; detail: string; href: string }

function prepLine(o: Opportunity) {
  if (!o.prep.length) return o.title
  const left = o.prep.filter((p) => !p.done).length
  return left ? `${o.title}. ${left} of ${o.prep.length} prep items left.` : `${o.title}. Prep complete.`
}

export function attention(s: HopData, today: string, now = Date.now()): AttentionItem[] {
  const items: AttentionItem[] = []
  const days = s.settings.followUpDays
  const flagged = new Set<string>()

  for (const o of s.opportunities) {
    if (isClosed(o)) continue
    const where = `#/career/${o.id}`
    const org = orgOf(o)
    if (o.stage === 'offer') {
      items.push({ level: 'critical', icon: 'award', title: `Offer from ${org} needs a response`, detail: o.title, href: where })
      flagged.add(o.id)
    }
    const next = nextEvent(o)
    if (next && next.date >= today) {
      const n = D.diffDays(next.date, today)
      if (n <= 3) {
        const when = n === 0 ? 'today' : n === 1 ? 'tomorrow' : D.relative(next.date, today)
        items.push({
          level: n <= 1 ? 'critical' : 'important',
          icon: next.label.toLowerCase().includes('interview') ? 'video' : 'clock',
          title: `${org} ${next.label.toLowerCase()} ${when}${next.time ? ` at ${next.time}` : ''}`,
          detail: prepLine(o),
          href: where,
        })
        flagged.add(o.id)
      }
    }
    if (o.deadline && rank(o.stage) < rank('applied')) {
      const n = D.diffDays(o.deadline, today)
      if (n >= 0 && n <= 2) {
        items.push({
          level: n <= 1 ? 'critical' : 'important',
          icon: 'flag',
          title: `${org} application closes ${n === 0 ? 'today' : n === 1 ? 'tomorrow' : D.relative(o.deadline, today)}`,
          detail: `${o.title}. Stage: ${STAGE_LABEL[o.stage]}.`,
          href: where,
        })
        flagged.add(o.id)
      }
    }
    const fu = followUp(o, today, days)
    if (fu) {
      items.push({
        level: 'important',
        icon: 'reply',
        title: fu.overdueBy > 0 ? `Follow-up with ${org} overdue by ${fu.overdueBy} day${fu.overdueBy === 1 ? '' : 's'}` : `Follow up with ${org} today`,
        detail: `No reply for ${fu.idle} days on ${o.title}.`,
        href: where,
      })
      flagged.add(o.id)
    }
  }

  const overdue = s.tasks.filter((t) => isOverdue(t, today) && !(t.opportunityId && flagged.has(t.opportunityId)))
  if (overdue.length) {
    items.push({
      level: 'important',
      icon: 'clock',
      title: overdue.length === 1 ? `“${overdue[0]!.title}” is overdue` : `${overdue.length} tasks are overdue`,
      detail: overdue.length === 1 ? D.dueLabel(overdue[0]!.dueDate!, today) : 'Reschedule or finish them.',
      href: '#/plan/tasks',
    })
  }

  // Never zero twice: the second miss in a row is the one to prevent.
  for (const h of s.habits) {
    if (!zeroLastTime(h, s.completions, today)) continue
    items.push({
      level: 'important',
      icon: 'leaf',
      title: `${h.name}: missed last time`,
      detail: h.minimum !== null ? `Do at least the minimum today: ${habitUnits(h, h.minimum)}. Never zero twice.` : 'Do some of it today, even a little. Never zero twice.',
      href: '#/plan/habits',
    })
  }
  items.push(...courseAttention(s, today))
  items.push(...loanAttention(s.books, today))

  for (const { account: a, date } of renewingSoon(s.accounts, today)) {
    const n = D.diffDays(date, today)
    const when = n === 0 ? 'today' : n === 1 ? 'tomorrow' : D.relative(date, today)
    items.push(a.status === 'trial'
      ? { level: n <= 1 ? 'critical' : 'important', icon: 'alert', title: `${a.name} free trial ends ${when}`, detail: 'Cancel before then if you don’t want to pay for it.', href: `#/notes/accounts?account=${a.id}` }
      : { level: 'important', icon: 'refresh', title: `${a.name} renews ${when}${a.cost ? ` for ${money(a.cost, a.currency)}` : ''}`, detail: 'Still using it? If not, cancel it before then.', href: `#/notes/accounts?account=${a.id}` })
  }

  items.push(...moneyAttention(s, today))

  const offsite = offsiteAttention(s.offsite, today, now)
  if (offsite) items.push(offsite)

  for (const g of s.goals) {
    if (g.status !== 'active') continue
    const h = goalHealth(g, s, today)
    if (h.tone === 'warning') items.push({ level: 'info', icon: 'target', title: `${g.name}: ${h.label.toLowerCase()}`, detail: h.detail || 'Pick the next small action.', href: `#/goals/${g.id}` })
  }

  const order = { critical: 0, important: 1, info: 2 }
  return items.sort((a, b) => order[a.level] - order[b.level])
}

/** Fixed costs due within a few days or past due, and a missing dollar or euro rate. */
function moneyAttention(s: HopData, today: string): AttentionItem[] {
  const items: AttentionItem[] = billsDue(s, today).map((c): AttentionItem => {
    const n = D.diffDays(c.due, today)
    const when = n < 0 ? `was due ${D.inSentence(c.due, today)}` : n === 0 ? 'is due today' : n === 1 ? 'is due tomorrow' : `is due ${D.relative(c.due, today)}`
    return { level: n <= 0 ? 'critical' : 'important', icon: 'receipt', title: `${c.name} ${when}: ${formatMoney(c.amount, c.currency)}`, detail: 'Once it’s paid, mark it Paid in Finances.', href: '#/finances' }
  })
  const missing = s.wallets.length ? monthSummary(s, monthOf(today), today).missingRates : []
  if (missing.length) items.push({ level: 'info', icon: 'money', title: `Add this month’s ${missing.join(' and ')} rate`, detail: 'Until then those amounts are left out of your month’s totals.', href: '#/finances/plan' })
  return items
}

/** Library books due back soon or overdue: return them, or renew while renewals are left. */
function loanAttention(books: Book[], today: string): AttentionItem[] {
  const items: AttentionItem[] = []
  for (const b of books) {
    const loan = openLoan(b)
    if (!loan) continue
    const state = loanState(loan, today)
    if (state.daysLeft > LOAN_NOTICE_DAYS) continue
    const when = state.daysLeft === 0 ? 'today' : state.daysLeft === 1 ? 'tomorrow' : `by ${D.relative(loan.dueOn, today)}`
    const renew = state.renewalsLeft === null ? 'Return it or renew it.' : state.renewalsLeft ? `Return it or renew it (${plural(state.renewalsLeft, 'renewal')} left).` : 'No renewals left, so return it.'
    items.push({
      level: state.daysLeft <= 1 ? 'critical' : 'important',
      icon: 'library',
      title: state.overdue ? `“${b.title}” is ${plural(-state.daysLeft, 'day')} overdue at the library` : `Return “${b.title}” ${when}`,
      detail: `${loan.library}. ${renew}`,
      href: `#/growth/reading?book=${b.id}`,
    })
  }
  return items
}

/** Course deadlines, final eligibility and academic-calendar deadlines that need a decision soon. */
function courseAttention(s: HopData, today: string): AttentionItem[] {
  const items: AttentionItem[] = []
  for (const { course: c, item: a, days } of upcoming(s.courses, today, 3)) {
    const exam = satInClass(a)
    // Exams get three days' notice; hand-ins two.
    if (!exam && days > 2) continue
    const prep = s.tasks.some((t) => t.assessmentId === a.id && isOpen(t))
    const time = dueTime(a)
    items.push({
      level: days <= 1 ? 'critical' : 'important',
      icon: exam ? 'file' : 'flag',
      title: `${c.code} ${a.title}${exam ? '' : ' due'} ${whenWord(a.due!, today)}${time ? ` at ${time}` : ''}`,
      detail: `${a.weight}% of the grade. ${prep ? 'Prep task planned.' : exam ? 'No prep planned yet.' : `${c.name}.`}`,
      href: `#/itu/courses/${c.id}`,
    })
  }
  for (const { course: c, item: a } of unsubmitted(s.courses, today)) {
    items.push({ level: 'important', icon: 'flag', title: `Did you submit ${c.code} ${a.title}?`, detail: `It was due ${D.inSentence(a.due!, today)}. Mark it submitted or add the score.`, href: `#/itu/courses/${c.id}` })
  }
  for (const c of taking(s.courses)) {
    const v = eligibility(c)
    if (!v) continue
    if (v.left !== null && v.left <= 1) {
      items.push({ level: 'important', icon: 'alert', title: v.left <= 0 ? `${c.code}: no absences left` : `${c.code}: 1 absence left before VF`, detail: `${c.name} allows ${c.vf!.maxAbsences}. You’ve used ${c.absences}.`, href: `#/itu/courses/${c.id}` })
    }
    if (!v.gradeOk) items.push({ level: 'critical', icon: 'alert', title: `${c.code}: in-term average below the VF limit`, detail: `${v.average} now, ${c.vf!.minInTerm} needed to take the final.`, href: `#/itu/courses/${c.id}` })
  }
  for (const k of s.keyDates) {
    const n = D.diffDays(k.date, today)
    if (k.kind === 'deadline' && n >= 0 && n <= 3) items.push({ level: n <= 1 ? 'critical' : 'important', icon: 'school', title: `${k.title} ${whenWord(k.date, today)}`, detail: 'İTÜ academic calendar', href: '#/itu/handbook' })
  }
  return items
}

/* ---- Agenda --------------------------------------------------------------------- */
export type AgendaItem =
  | { kind: 'event'; type: string; date: string; time: string | null; end: string | null; title: string; ref: HopData['events'][number] }
  | { kind: 'work'; type: 'work'; date: string; time: string; end: string; title: string; ref: Task; state: WorkState }
  | { kind: 'task'; type: 'task'; date: string; time: null; title: string; ref: Task }
  | { kind: 'deadline'; type: 'deadline'; date: string; time: null; title: string; ref: Opportunity }
  | { kind: 'oppEvent'; type: 'assessment'; date: string; time: string | null; title: string; ref: Opportunity }
  | { kind: 'milestone'; type: 'milestone'; date: string; time: null; title: string; ref: Goal }
  | { kind: 'assessment'; type: 'exam' | 'coursework'; date: string; time: string | null; title: string; ref: Course; weight: number }
  | { kind: 'keyDate'; type: 'uni'; date: string; time: null; title: string; ref: KeyDate }
  | { kind: 'loan'; type: 'loan'; date: string; time: null; title: string; ref: Book }
  | { kind: 'renewal'; type: 'renewal'; date: string; time: null; title: string; ref: Account }
  | { kind: 'class'; type: 'class'; date: string; time: string; end: string; room: string; title: string; ref: Course }

export type AgendaGroup = { date: string; items: AgendaItem[] }

/**
 * Everything dated between two days (inclusive), in time order: events, tasks, application
 * deadlines, scheduled opportunity steps and goal milestones. The calendar also asks for
 * completed tasks, so past days show what was done, and for classes, which Today shows on its own.
 */
export function agendaItems(s: HopData, from: string, to: string, { includeDone = false, includeClasses = false, includeWork = false } = {}): AgendaItem[] {
  const inRange = (d: string | null): d is string => Boolean(d) && d! >= from && d! <= to
  const items: AgendaItem[] = []
  for (const e of s.events) {
    for (const o of eventOccurrences(e, from, to)) items.push({ kind: 'event', type: e.type === 'other' || e.type === 'meeting' || e.type === 'personal' ? 'event' : e.type, date: o.date, time: o.start, end: o.end, title: e.title, ref: e })
  }
  for (const t of s.tasks) {
    const open = isOpen(t)
    if (!open && !(includeDone && t.status === 'completed')) continue
    const d = t.scheduledDate || t.dueDate || (!open && t.completedAt ? D.ymdOf(t.completedAt) : null)
    if (inRange(d)) items.push({ kind: 'task', type: 'task', date: d, time: null, title: t.title, ref: t })
  }
  for (const o of s.opportunities) {
    if (isClosed(o)) continue
    if (o.deadline && rank(o.stage) < rank('applied') && inRange(o.deadline)) items.push({ kind: 'deadline', type: 'deadline', date: o.deadline, time: null, title: `${orgOf(o)} application deadline`, ref: o })
    const next = nextEvent(o)
    if (next && inRange(next.date) && !s.events.some((e) => e.opportunityId === o.id && e.date === next.date)) {
      items.push({ kind: 'oppEvent', type: 'assessment', date: next.date, time: next.time, title: `${orgOf(o)}: ${next.label}`, ref: o })
    }
  }
  const activeGoals = new Map(s.goals.filter((g) => g.status === 'active').map((g) => [g.id, g]))
  for (const m of s.milestones) {
    const g = m.goalId ? activeGoals.get(m.goalId) : undefined
    if (g && !m.done && inRange(m.date)) items.push({ kind: 'milestone', type: 'milestone', date: m.date, time: null, title: m.title, ref: g })
  }
  for (const c of taking(s.courses)) {
    for (const a of c.grading) {
      if (isPending(a) && inRange(a.due)) items.push({ kind: 'assessment', type: isExam(a) ? 'exam' : 'coursework', date: a.due, time: dueTime(a), title: `${c.code}: ${a.title}`, ref: c, weight: a.weight })
    }
  }
  for (const k of s.keyDates) if (inRange(k.date)) items.push({ kind: 'keyDate', type: 'uni', date: k.date, time: null, title: k.title, ref: k })
  for (const b of s.books) {
    const loan = openLoan(b)
    if (loan && inRange(loan.dueOn)) items.push({ kind: 'loan', type: 'loan', date: loan.dueOn, time: null, title: `Return “${b.title}”`, ref: b })
  }
  for (const a of s.accounts) {
    const date = nextRenewal(a, from)
    if (date && inRange(date)) items.push({ kind: 'renewal', type: 'renewal', date, time: null, title: a.status === 'trial' ? `${a.name} trial ends` : `${a.name} renews`, ref: a })
  }
  if (includeClasses) {
    for (const { course: c, slot, date } of classesBetween(s, from, to)) items.push({ kind: 'class', type: 'class', date, time: slot.start, end: slot.end, room: slot.room, title: `${c.code} ${c.name}`, ref: c })
  }
  // Repeating work belongs on the Calendar and in Your day, not in Today's "Coming up".
  if (includeWork) {
    for (const o of workBetween(s, from, to, D.today())) items.push({ kind: 'work', type: 'work', date: o.date, time: o.start, end: o.end, title: o.task.title, ref: o.task, state: o.state })
  }
  const kindOrder = { class: 0, event: 1, work: 2, assessment: 3, oppEvent: 4, deadline: 5, keyDate: 6, loan: 7, renewal: 8, milestone: 9, task: 10 }
  return items.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99') || kindOrder[a.kind] - kindOrder[b.kind])
}

/**
 * How much an entry matters in a calendar day cell, which only has room for a few: 0 for what
 * mustn't be missed, 3 for routine. Time order alone puts untimed tasks and deadlines after a
 * full day of timed routine, so they never showed.
 */
function cellTier(item: AgendaItem) {
  switch (item.kind) {
    case 'assessment':
    case 'deadline':
    case 'oppEvent':
      return 0
    case 'task':
    case 'milestone':
    case 'keyDate':
    case 'renewal':
    case 'loan':
      return 1
    case 'class':
      return 2
    case 'work':
      return 3
    case 'event':
      // An event for an opportunity stands in for its next step, so it ranks with the steps.
      if (item.type === 'interview' || item.type === 'deadline' || item.ref.opportunityId) return 0
      return item.ref.repeat && item.ref.type === 'personal' ? 3 : 2
  }
}

/** A day's entries for its calendar cell: most important first, then in time order (the day panel keeps time order). */
export function calendarCellOrder(items: AgendaItem[]): AgendaItem[] {
  // `agendaItems` already sorts by time, and sort is stable, so each tier stays in time order.
  return [...items].sort((a, b) => cellTier(a) - cellTier(b))
}

/** Where an agenda entry leads: its opportunity, goal or the review. Tasks open their editor instead. */
export function agendaHref(item: AgendaItem) {
  if (item.kind === 'event') return item.ref.opportunityId ? `#/career/${item.ref.opportunityId}` : item.type === 'review' ? '#/review' : ''
  if (item.kind === 'milestone') return `#/goals/${item.ref.id}`
  if (item.kind === 'assessment' || item.kind === 'class') return `#/itu/courses/${item.ref.id}`
  if (item.kind === 'keyDate') return '#/itu/handbook'
  if (item.kind === 'loan') return `#/growth/reading?book=${item.ref.id}`
  if (item.kind === 'renewal') return `#/notes/accounts?account=${item.ref.id}`
  return item.kind === 'task' ? '' : `#/career/${item.ref.id}`
}

/** "Interview", "Exam, 25%", "İTÜ calendar". */
export function agendaLabel(item: AgendaItem) {
  const label = (AGENDA_META[item.type] ?? AGENDA_META.event!)[1]
  return item.kind === 'assessment' ? `${label}, ${item.weight}%` : label
}

/** Open items from `from` through the next `span` days, grouped by day. */
export function agenda(s: HopData, from: string, span: number): AgendaGroup[] {
  const groups: AgendaGroup[] = []
  for (const item of agendaItems(s, from, D.addDays(from, span))) {
    let group = groups.at(-1)
    if (!group || group.date !== item.date) groups.push((group = { date: item.date, items: [] }))
    group.items.push(item)
  }
  return groups
}

/* ---- Review facts ---------------------------------------------------------------- */
/** Time a logged habit took: the minutes logged, or for pages and times, its minutes in proportion to the target. */
export function habitMinutes(h: Pick<Habit, 'unit' | 'target' | 'minutes' | 'slots'>, c: Pick<HabitCompletion, 'amount'> & Partial<Pick<HabitCompletion, 'date'>>) {
  const target = c.date ? targetOn(h, c.date) : h.target
  const amount = c.amount ?? target
  return h.unit === 'minutes' ? amount : Math.round(h.minutes * (amount / target))
}

const RESPONSE_TYPES = ['email_received', 'call', 'interview_scheduled', 'assessment_received']

/** What Hop recorded between two dates (inclusive). Habits only count days up to today. */
function periodFacts(s: HopData, from: string, to: string, today: string): WeekFacts {
  const within = (ymd: string | null | undefined) => Boolean(ymd) && ymd! >= from && ymd! <= to
  const done = s.tasks.filter((t) => t.completedAt && within(D.ymdOf(t.completedAt)))
  let due = 0
  let hit = 0
  for (const h of s.habits.filter((x) => x.active)) {
    for (let ymd = from; ymd <= to && ymd <= today; ymd = D.addDays(ymd, 1)) {
      const day = habitCounts(h, s.completions, ymd, today)
      if (!day.counts) continue
      due++
      if (day.kept) hit++
    }
  }
  const learningGoals = new Set(s.goals.filter((g) => g.area === 'Learning').map((g) => g.id))
  const learningMin =
    done.filter((t) => t.goalId && learningGoals.has(t.goalId)).reduce((total, t) => total + (t.estimatedMinutes || 0), 0) +
    s.completions.filter((c) => within(c.date) && !c.skipped).reduce((total, c) => {
      const h = s.habits.find((x) => x.id === c.habitId)
      // A habit linked to the language track is the plan's time, already counted from its sessions.
      const track = h?.goalId && h.goalId === s.settings.languageTrack?.goalId
      return total + (h && h.goalId && learningGoals.has(h.goalId) && !track ? habitMinutes(h, c) : 0)
    }, 0) +
    // Language practice is learning time too.
    s.practiceSessions.filter((p) => within(p.date)).reduce((total, p) => total + p.minutes, 0)
  const timeline = s.opportunities.flatMap((o) => o.activities)
  return {
    tasks: done.length,
    habitsPct: due ? Math.round((hit / due) * 100) : 0,
    learningMin,
    applications: s.opportunities.filter((o) => within(o.appliedDate)).length,
    responses: timeline.filter((e) => RESPONSE_TYPES.includes(e.type) && within(D.ymdOf(e.at))).length,
    interviews: s.events.filter((e) => e.type === 'interview' && within(e.date)).length + timeline.filter((e) => e.type === 'interview' && within(D.ymdOf(e.at))).length,
    shipped: done.filter((t) => t.projectId).map((t) => t.title),
    evidence: s.evidence.filter((e) => within(e.date)).map((e) => e.title),
    work: workFacts(s, from, to, today),
    habits: habitFacts(s, from, to, today),
  }
}

export function weekFacts(s: HopData, weekStart: string, today = D.today()): WeekFacts {
  return periodFacts(s, weekStart, D.addDays(weekStart, 6), today)
}

export const monthEnd = (monthStart: string) => D.addDays(D.addMonths(monthStart, 1), -1)

/**
 * The month to review: last month during the first week of a new month, until its review is
 * complete, otherwise the current month.
 */
export function reviewMonth(reviews: Pick<MonthlyReview, 'monthStart' | 'status'>[], today = D.today()) {
  const current = D.startOfMonth(today)
  const previous = D.addMonths(current, -1)
  const previousDone = reviews.some((r) => r.monthStart === previous && r.status === 'completed')
  return D.dayOfMonth(today) <= 7 && !previousDone ? previous : current
}

export function monthFacts(s: HopData, monthStart: string, today = D.today()): MonthFacts {
  const end = monthEnd(monthStart)
  const within = (ymd: string | null | undefined) => Boolean(ymd) && ymd! >= monthStart && ymd! <= end
  const base = periodFacts(s, monthStart, end, today)
  const doneTasks = s.tasks.filter((t) => t.completedAt && within(D.ymdOf(t.completedAt)))
  const checkIns = s.completions.filter((c) => within(c.date) && !c.skipped)
  const evidence = s.evidence.filter((e) => within(e.date))
  const reached = s.milestones.filter((m) => m.done && within(m.date))
  const meaningful = new Set([...doneTasks.map((t) => D.ymdOf(t.completedAt!)), ...checkIns.map((c) => c.date), ...evidence.map((e) => e.date!), ...reached.map((m) => m.date)])

  const goals = s.goals
    .filter((g) => g.status !== 'archived' && g.status !== 'abandoned' && D.ymdOf(g.createdAt) <= end)
    .map((g) => {
      const to = g.history.filter((point) => point.date <= end).at(-1)?.progress ?? g.progress
      const from = g.history.filter((point) => point.date < monthStart).at(-1)?.progress ?? (D.ymdOf(g.createdAt) >= monthStart ? 0 : to)
      return { name: g.name, from, to, active: g.status === 'active' }
    })
    .filter((g) => g.active || g.from !== g.to)
    .map(({ name, from, to }) => ({ name, from, to }))

  // An area is neglected when it has an active goal but nothing linked to its goals happened this month.
  const goalArea = new Map(s.goals.map((g) => [g.id, g.area]))
  const habitGoal = new Map(s.habits.map((h) => [h.id, h.goalId]))
  const touched = new Set([
    ...doneTasks.map((t) => t.goalId),
    ...checkIns.map((c) => habitGoal.get(c.habitId)),
    ...evidence.map((e) => e.goalId),
    ...reached.map((m) => m.goalId),
  ].map((id) => id && goalArea.get(id)).filter(Boolean))
  const activeAreas = new Set(s.goals.filter((g) => g.status === 'active' && g.area).map((g) => g.area!))
  const neglectedAreas = GOAL_AREAS.filter((area) => activeAreas.has(area) && !touched.has(area))

  const timeline = s.opportunities.flatMap((o) => o.activities)
  return {
    tasks: base.tasks,
    meaningfulDays: meaningful.size,
    habitsPct: base.habitsPct,
    learningMin: base.learningMin,
    applications: base.applications,
    responses: base.responses,
    interviews: base.interviews,
    offers: timeline.filter((e) => e.type === 'offer_received' && within(D.ymdOf(e.at))).length,
    goals,
    projectsCompleted: s.projects.filter((p) => p.status === 'deployed' && within(p.endDate)).map((p) => p.name),
    milestones: reached.map((m) => m.title),
    evidence: base.evidence,
    neglectedAreas,
    work: base.work,
    habits: base.habits,
  }
}

/* ---- Career analytics --------------------------------------------------------------- */
const reachedRank = (o: Opportunity) => rank(isClosed(o) ? o.reachedStage ?? 'applied' : o.stage)

export function funnel(opps: Opportunity[]) {
  const applied = opps.filter((o) => o.appliedDate)
  const reached = (o: Opportunity, stage: OpportunityStage) => reachedRank(o) >= rank(stage)
  return {
    n: applied.length,
    steps: [
      { key: 'applied', label: 'Applied', count: applied.length },
      { key: 'screening', label: 'Got a response', count: applied.filter((o) => reached(o, 'screening')).length },
      { key: 'interview', label: 'Interviewed', count: applied.filter((o) => reached(o, 'interview')).length },
      { key: 'assessment', label: 'Assessment', count: applied.filter((o) => reached(o, 'assessment')).length },
      { key: 'offer', label: 'Offer', count: applied.filter((o) => reached(o, 'offer')).length },
    ],
  }
}

type GroupRate = { key: string; applied: number; responses: number; interviews: number; offers: number }

export function groupRates(opps: Opportunity[], keyOf: (o: Opportunity) => string | null | undefined): GroupRate[] {
  const map = new Map<string, GroupRate>()
  for (const o of opps.filter((x) => x.appliedDate)) {
    const key = keyOf(o) || 'Unknown'
    const group = map.get(key) ?? { key, applied: 0, responses: 0, interviews: 0, offers: 0 }
    group.applied++
    const r = reachedRank(o)
    if (r >= rank('screening')) group.responses++
    if (r >= rank('interview')) group.interviews++
    if (r >= rank('offer')) group.offers++
    map.set(key, group)
  }
  return [...map.values()].sort((a, b) => b.applied - a.applied)
}

/* ---- Search -------------------------------------------------------------------------- */
export type SearchResult = { group: string; icon: string; title: string; meta: string; href: string }

export function search(s: HopData, query: string): SearchResult[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const has = (...values: (string | null | undefined)[]) => values.filter(Boolean).join(' ').toLowerCase().includes(q)
  const out: SearchResult[] = []
  for (const g of s.goals) if (has(g.name, g.why)) out.push({ group: 'Goals', icon: 'goals', title: g.name, meta: g.status, href: `#/goals/${g.id}` })
  for (const t of s.tasks) if (has(t.title, t.description)) out.push({ group: 'Tasks', icon: 'check', title: t.title, meta: t.status === 'completed' ? 'Done' : t.dueDate ? D.dueLabel(t.dueDate) : 'Open', href: `#/plan/tasks?task=${t.id}` })
  for (const o of s.opportunities) if (has(o.title, o.organization, o.technologyTags.join(' '), o.notes)) out.push({ group: 'Opportunities', icon: 'career', title: `${orgOf(o)}: ${o.title}`, meta: STAGE_LABEL[o.stage], href: `#/career/${o.id}` })
  for (const c of s.contacts) if (has(c.name, c.organization, c.role)) out.push({ group: 'People', icon: 'user', title: c.name, meta: [c.role, c.organization].filter(Boolean).join(', '), href: `#/career/people?contact=${c.id}` })
  for (const k of s.skills) if (has(k.name, k.category)) out.push({ group: 'Skills', icon: 'growth', title: k.name, meta: PROOF_LABEL[proofLevel(k, s.evidence, D.today()).level], href: `#/growth/skills?skill=${k.id}` })
  for (const p of s.projects) if (has(p.name, p.blurb, p.stack.join(' '))) out.push({ group: 'Projects', icon: 'code', title: p.name, meta: p.status, href: `#/growth/projects?project=${p.id}` })
  for (const e of s.evidence) if (has(e.title)) out.push({ group: 'Evidence', icon: 'award', title: e.title, meta: e.date ? D.short(e.date) : '', href: '#/growth/evidence' })
  const courseCode = (id: string | null) => s.courses.find((c) => c.id === id)?.code
  for (const c of s.courses) if (has(c.code, c.name)) out.unshift({ group: 'Courses', icon: 'school', title: `${c.code} ${c.name}`, meta: c.status === 'taking' ? 'This term' : capitalize(c.status), href: `#/itu/courses/${c.id}` })
  for (const r of s.resources) {
    if (!has(r.title, r.body, r.source, r.topics.join(' '))) continue
    out.push(r.kind === 'note'
      ? { group: 'Notes', icon: 'notes', title: r.title, meta: courseCode(r.courseId) ?? (r.topics.join(', ') || 'Note'), href: `#/notes?note=${r.id}` }
      : { group: 'Library', icon: RESOURCE_KINDS[r.kind][0], title: r.title, meta: courseCode(r.courseId) ?? 'General', href: `#/itu/library?item=${r.id}` })
  }
  for (const a of s.accounts) if (has(a.name, a.login, a.purpose)) out.push({ group: 'Accounts', icon: 'key', title: a.name, meta: a.login ?? a.purpose, href: `#/notes/accounts?account=${a.id}` })
  for (const i of s.ideas) if (has(i.title, i.question)) out.push({ group: 'Ideas', icon: 'bulb', title: i.title, meta: IDEA_STAGE_LABEL[i.stage], href: `#/itu/research?idea=${i.id}` })
  for (const b of s.books) if (has(b.title, b.author, b.why, b.suggestedBy, b.topics.join(' '), b.takeaways.join(' '))) out.push({ group: 'Reading', icon: 'library', title: b.title, meta: [b.author, BOOK_STATUS_LABEL[b.status]].filter(Boolean).join(', '), href: `#/growth/reading?book=${b.id}` })
  for (const f of s.finds) if (has(f.title, f.why, f.topics.join(' '))) out.push({ group: 'Radar', icon: FIND_KINDS[f.kind][0], title: f.title, meta: f.status === 'inbox' ? 'In the inbox' : FIND_STATUS_LABEL[f.status], href: `#/growth/radar?status=${f.status}` })
  return out.slice(0, 50)
}

const workModeLabel = { remote: 'remote', hybrid: 'hybrid', 'on-site': 'on-site' }

/** "Istanbul, hybrid" */
export function placeOf(o: Opportunity) {
  const place = [o.location, o.workMode ? workModeLabel[o.workMode] : null].filter(Boolean).join(', ')
  return place || 'Location not set'
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

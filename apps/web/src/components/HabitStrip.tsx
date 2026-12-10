// A habit's last seven days as squares, and how many days it was kept over the last four weeks.
// Shared by the habit row and the habit panel.
import * as D from '../lib/dates.ts'
import { habitWeek, plural } from '../lib/rules.ts'
import type { HabitState } from '../lib/rules.ts'
import type { Habit } from '../lib/types.ts'
import { useHop } from '../store/store.ts'

const DAY_STATE: Record<HabitState, string> = { done: 'done', minimum: 'minimum kept', some: 'some done', none: 'not done', skipped: 'skipped' }
const square = (state: HabitState, due: boolean) => (state === 'done' ? 'on' : state === 'skipped' ? 'skip' : state !== 'none' ? 'part' : due ? 'miss' : 'off')

/** `summary`: also "3 of 12 days kept" over the last four weeks, as the habit row shows it. */
export function HabitStrip({ habit, className = 'habit-consistency', summary = true }: { habit: Habit; className?: string; summary?: boolean }) {
  const { data } = useHop()
  const week = habitWeek(habit, data.completions, D.today())
  const kept = week.days.filter((d) => d.state === 'done' || d.state === 'minimum').length
  // Skipped days aren't counted either way, so they leave the "scheduled" count too.
  const counted = week.days.filter((d) => d.due && d.state !== 'skipped').length
  return (
    <div className={className}>
      <span aria-label={`Last 7 days: ${kept} of ${counted} scheduled days kept`} className="habit-strip">
        {week.days.map((day) => (
          <span className="habit-day" key={day.date} title={`${D.withDay(day.date)}: ${day.due || day.state !== 'none' ? DAY_STATE[day.state] : 'not scheduled'}`}>
            <i className={`${square(day.state, day.due)}${day.isToday ? ' today' : ''}`} />
            <b aria-hidden="true" className={day.isToday ? 'is-today' : undefined}>{D.DAYS[D.weekday(day.date)]![0]}</b>
          </span>
        ))}
      </span>
      {summary && (
        <span className="xs muted num" title={week.scheduled ? `${week.rate}% of scheduled days in the last 4 weeks${week.minimum ? `, ${week.minimum} of them at the minimum` : ''}${week.skipped ? `, ${week.skipped} skipped` : ''}` : undefined}>
          {week.scheduled ? `${week.done} of ${plural(week.scheduled, 'day')} kept` : 'New: no full day yet'}
        </span>
      )}
    </div>
  )
}

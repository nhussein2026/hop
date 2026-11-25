# Proposal: Week Plan (Timed Habits, Repeating Work, Your Day, Timetable)

Written 2026-10-26. This is the design handed to implementation: context, the decisions already made, the design, acceptance criteria and what is deliberately not built. **Version: v1.4.0** (agreed 2026-10-26). It builds on [Hop proposal A](2026-10-hop-improvements.md#a-habit-amounts-and-minimums) (habit amounts and minimums) and [Hop proposal C](2026-10-hop-improvements.md#c-classes-on-the-calendar) (classes on the Calendar), and it **absorbs [Hop proposal F](2026-10-hop-improvements.md#f-repeating-events)** (repeating events).

| # | Part | Size |
| --- | --- | --- |
| W1 | [Weekly time slots](#w1-weekly-time-slots-the-shared-piece): one shape and one helper for "every Monday 09:00–11:00 from date X to date Y" | Small |
| W2 | [Timed habits](#w2-timed-habits) | Small to medium |
| W3 | [Repeating work tasks](#w3-repeating-work-tasks) with a tick per day | Medium |
| W4 | [Repeating events](#w4-repeating-events) (proposal F, moved here) | Small |
| W5 | [Today → Your day](#w5-today--your-day): the day as a timeline | Medium |
| W6 | [Calendar → Timetable](#w6-calendar--timetable): the week as an hour grid | Medium |

## Context

Someone with a fixed weekly timetable of classes, part-time work and timed routines can't enter it in Hop. A week planned hour by hour, often in two phases (before and after a course starts), can only live as text in a note, because:

- Habits have days and minutes, but no time of day, and one length for every day (a volunteering habit may be 45 minutes on weekdays and 2 hours on Saturday).
- Tasks have a date but no time, and don't repeat. Work that happens every weekday at a fixed time can only be entered as one task per day.
- Events have a time but don't repeat (proposal F).
- Today lists habits newest first, with no times; Calendar's week view is a list per day, not a timetable.

Decided 2026-10-26:

| Question | Decision |
| --- | --- |
| How should paid and volunteer work appear? | **Not as habits.** Work happens at set times each week, so a job's hours are a **task with its times**, ticked done each day. |
| Meetings? | **Events** at their real time (a study group on Tuesday and Saturday). |
| Meals, rest, travel, free time? | **Habits**, so the whole day is visible, free time included. |
| Build where and when? | In a separate implementation conversation. The week is entered **after** the release, not as dozens of dated copies before it. |

Hop's own model is kept: a **task** is work you tick done, an **event** is an appointment, a **habit** is a repeated behaviour, a **class** belongs to a course. They stay separate entities; they only share the way their times are described (W1).

---

## W1. Weekly Time Slots (the Shared Piece)

### Shape

```ts
/** "Every <day> from <start> to <end>", optionally only between two dates. */
export interface TimeSlot {
  day: number;          // 0 Sunday … 6 Saturday
  start: string;        // "HH:MM"
  end: string;          // "HH:MM", after start; "24:00" allowed for a block that runs to midnight
  from?: ISODate | null;  // first date this slot applies (inclusive)
  until?: ISODate | null; // last date this slot applies (inclusive)
}
```

- Put it in `packages/domain/src/common.ts` (or a new `schedule.ts`). Course `ClassSlot` (`day`, `start`, `end`, `room`) keeps its shape; if convenient, define `ClassSlot extends TimeSlot { room }` so C and W share the helper.
- **`from` / `until` on each slot is what handles phases.** One habit can have "Mon 18:00–19:30 until 13 Dec" and "Mon 20:00–20:45 from 14 Dec" without being split in two, so its history and consistency stay in one place.
- Several slots on the same day are allowed (Volunteering Mon 18:00–19:30 and 20:00–20:45).
- Validation (`packages/validation`): `HH:MM`, end after start, `from` ≤ `until`, at most 21 slots per item.

### Helper

A pure function in `apps/web/src/lib/schedule.ts`, tested in `schedule.test.ts`:

```ts
occurrences(slots: TimeSlot[], from: ISODate, to: ISODate, skips: ISODate[] = []): { date: ISODate; start: string; end: string }[]
```

Sorted by date then start. Uses `lib/dates.ts` only (weekday of a date in the user's timezone). Shared by W2–W6 and by classes (C).

---

## W2. Timed Habits

### Data model

- `habits.slots`: `TimeSlot[]`, JSON, default `[]`. Empty = an untimed habit, exactly as today.
- When `slots` is not empty, `days` is derived from it on save (the set of slot days, ignoring slots whose `until` has passed) so every existing rule that reads `days` keeps working.
- **A day's length:** for a habit with slots, that day's minutes are the sum of its slots that day. With proposal A's `target` in minutes, a timed habit's target on a day defaults to that day's length unless the user set an explicit target. This removes the backlog row "Different minutes per day on one habit".
- `habitDue` must respect `from` / `until`: a habit is due on a date only if some slot applies to that date.

### Screens

- **Habit form:** a "Times" section under Days: add a row per slot (day chips, start, end, optional "from / until"). A shortcut "Same time on all chosen days" fills one row per ticked day. Keep the form short for untimed habits: the section is collapsed until "Add a time" is pressed.
- **Habit rows** (Today, Plan → Habits) show the time when there is one: "18:00–19:30 · Volunteering".

### Acceptance

- A habit with Mon 18:00–19:30 (until 13 Dec) and Mon 20:00–20:45 (from 14 Dec) is due on Monday 7 Dec from 18:00 and on Monday 14 Dec from 20:00, and its 4-week consistency runs across both.
- An untimed habit behaves exactly as before.
- Volunteering on Saturday 10:00–12:00 has a 2 h target that day and 45 min on Monday from 14 Dec.

---

## W3. Repeating Work Tasks

### Problem

A part-time job, a second job and a weekly volunteer task happen at fixed times every week and must be **ticked per day**, not once. A single task can't do that, and a task per day means hundreds of rows.

### Data model

- `tasks.repeat`: `TimeSlot[] | null`. Null = an ordinary task, unchanged.
- A repeating task is a **series**. Its `status` stays `todo` while the series runs; `scheduledDate` / `dueDate` are not used (validation rejects them together with `repeat`).
- New table `task_completions (task_id, date, completed_at, skipped)`: one row per occurrence that was ticked done or skipped.
- `estimatedMinutes` for an occurrence = its slot length (the stored value is ignored for repeating tasks).
- The series ends when every slot's `until` has passed; it can also be marked completed or cancelled as a whole, which stops future occurrences and keeps the history.

### Rules

- **No pile-up.** An unticked past occurrence is history ("Missed: Mon 26 Oct"). It never shows as overdue, and it never appears on another day's Today. Repeating work that wasn't done yesterday is not today's job; "never zero twice" is about the next scheduled time.
- **Skip** one occurrence: stored as `skipped = true` ("No shift today"); it counts neither as done nor as missed.
- Goal and project links apply to every occurrence.
- **Next up ignores timed occurrences.** Timed work belongs to the timeline (W5), where the "Now" row plays that role; otherwise a shift becomes "Next up" hours before it starts.
- Plan → Tasks: a **Repeating** filter chip lists the series with their times ("Mon–Thu 09:00–13:00, Fri 10:00–14:00"). Repeating tasks don't appear under "No date".
- Calendar and agenda: one item per occurrence (via `occurrences`), with time, ticked or not.
- Reviews (weekly and monthly facts): count occurrences done, skipped and missed per series ("Acme: 4 of 5 done, 1 skipped").

### API

- `POST /api/tasks` and `PATCH /api/tasks/:id` accept `repeat`.
- `POST /api/tasks/:id/occurrences` `{ date, skipped? }` ticks or skips one; `DELETE /api/tasks/:id/occurrences/:date` undoes it.
- `GET` returns the completions for the last 4 weeks with the tasks, like habit completions.

### Acceptance

- "Acme shift" with Mon/Tue/Thu 09:00–13:00, Wed 09:00–12:50 and Fri 10:00–14:00 shows one occurrence on each weekday at those times, none at weekends.
- Ticking Monday's occurrence doesn't tick Tuesday's. An unticked Monday doesn't appear on Tuesday's Today.
- Skipping Wednesday shows "Skipped" there and counts as neither done nor missed.
- "Globex" with slots until 15 Dec stops showing on 16 Dec.
- An ordinary task (no `repeat`) behaves exactly as before.

---

## W4. Repeating Events

[Proposal F](2026-10-hop-improvements.md#f-repeating-events), moved here and built on W1 so one event can have **different times on different days** (a study group: Tue 18:00, Sat 10:00).

- `events.repeat`: `TimeSlot[] | null`, plus `skips: ISODate[]` for "skip this one". `date` / `startTime` / `endTime` stay for one-off events.
- Occurrences are worked out on the fly; no row per occurrence. Editing applies to the whole series; "Skip this one" is the only per-occurrence action (no "this one or all" dialog).
- Deleting the event removes every occurrence.
- New event dialog: a "Repeats every week" switch that turns the date and time fields into slot rows. Keep C's line "A class that repeats every week? Add it as a course".

### Acceptance

F's criteria, plus: one event with Tue 18:00–19:00 and Sat 10:00–11:00 shows on both days at its own time.

---

## W5. Today → Your Day

### Design

A new section **Your day**, right under **Next up**, open by default:

- A chronological list of everything timed today: classes (C), events (one-off and repeating), repeating task occurrences, timed habits. Each row: `start–end`, title, a small kind icon, and the tick for tasks and habits (habits use proposal A's control).
- **Now:** the block running at the current time is highlighted ("Now · until 13:00"). Blocks that ended are dimmed and collapsed behind "Show earlier (6)". The list starts at the current block, so on a phone the first screen shows now and next.
- Overlaps are shown side by side as one row (a study group that starts during a language practice block), not as an error. They happen on real days.
- A gap of 30 minutes or more between blocks shows as a thin "Free · 30 min" line, so the day's shape is readable.
- Untimed habits and dated tasks stay in their existing sections below, unchanged.
- **Language track:** the track's plan section stays as it is. A timed habit can link to the track (`habit.languageTrack: boolean`, or reuse `goalId` = the track's goal) so its row shows "Türkçe · 1 h 05 left today" and opens the plan, instead of a second tick for the same minutes. Such a habit must not add to learning totals (the plan's sessions already do).
- Header line: "Friday 30 Oct. 14 blocks, 9 to go."

### Acceptance

- At 10:00 on a Monday, Your day starts with "Now · Acme shift 09:00–13:00", then the rest of the day; the morning's earlier blocks are behind "Show earlier".
- Ticking a task occurrence or a habit in Your day is the same action as ticking it elsewhere.
- A day with nothing timed shows no Your day section at all.
- 375 px: no horizontal scroll; long titles wrap under the time.

---

## W6. Calendar → Timetable

### Design

- Week view gets a **List / Timetable** switch (remembered per device). List is today's view; Timetable is an hour grid.
- Timetable: one column per day of the week (week start from Settings), rows from the earliest to the latest timed item of the week, at least 06:00–24:00. Blocks are placed by time and height, coloured by entity: class, event, task, habit. A legend sits above the grid.
- Untimed items (dated tasks, deadlines, milestones) sit in a strip above the grid in each day's column.
- Clicking a block opens the item (the task, habit or event drawer).
- Phone: one day at a time with the day chips above (Mon … Sun), swiping or tapping to change day; the same hour grid in a single column.
- Month view is unchanged except that timed occurrences show with their time prefix, like events today.

### Acceptance

- A full week of made-up blocks shows every block at its time, with a Globex shift at 16:00 on Monday and 17:00 on Tuesday.
- A block of 15 minutes is still visible (minimum height, title in its tooltip).
- Switching weeks keeps the Timetable mode.

---

## Data, Backups, Docs

- Migration: `habits.slots` (JSON, default `[]`), `tasks.repeat` (JSON, nullable), `events.repeat` (JSON, nullable), `events.skips` (JSON, default `[]`), new table `task_completions`. Only `ADD COLUMN` and `CREATE TABLE`.
- Backups: add the columns and table to the snapshot schema with defaults, so **older backups still restore**; a MINOR snapshot version.
- Docs: `HOP_PRODUCT_SPEC.md` (§13 Habits, §15 Tasks, §4.7 Event, §9 Today: the "Your day" section), `DATABASE.md`, `API.md`, `README.md` (Today and Calendar rows).
- Tests: `schedule.test.ts` (from/until edges, two slots a day, weekday in the user's timezone, skips), API tests for occurrences, a restore test with a pre-week-plan backup.

## Not Building

| Idea | Why not |
| --- | --- |
| A new "block" entity for everything timed | Breaks Hop's separation of task, habit, event and class; work is ticked like a task and a meeting is an event. |
| Dated copies of every occurrence | Hundreds of rows to enter, edit and delete; occurrences are worked out on the fly instead. |
| "This one or all of them" editing, moving one occurrence | Skip covers the real cases (no shift today, visitors). Revisit if it hurts. |
| Drag and drop on the timetable | Later, if editing through the drawer proves slow. |
| Push or sound reminders | Hop's notifications are in-app only; out of scope here. |

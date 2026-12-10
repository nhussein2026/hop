# Proposal: Fixes from the Notes, Easier Calendar, Finances That Get Used

Written 2026-11-18. Sources: a list of requests kept in Hop's own Notes, and problems found while using v1.5.0. Every finding below was checked against the code (v1.5.0).

**Agreed 2026-11-18:** the versions below; they're in the [ROADMAP](../ROADMAP.md). The fixes became v1.5.2, not v1.5.1: v1.5.1 is the public mirror, which changes nothing in how Hop works. On 2026-11-28 they moved to v1.5.3, so the new README could be released as v1.5.2 and be public from the first day.

| # | Change | From | Version | Size |
| --- | --- | --- | --- | --- |
| P | [Four bugs](#p-v153-four-bugs): event type, moving an application back, hidden calendar items, deleting a wish | Found while using v1.5.0 | **v1.5.3**, right after the public mirror (v1.5.1) and the README (v1.5.2) | Small |
| K | [Edit and delete checkpoints](#k-edit-and-delete-checkpoints) | Language track | **v1.7.0**, released 2026-12-04 | Small |
| C | [Calendar you can browse](#c-a-calendar-you-can-browse): routine out of the way, filters that combine, events in search | Notes | **v1.8.0** | Medium |
| R | [Rejection in the Stage panel](#r-rejection-in-the-stage-panel) | Notes | **v1.8.0** | Small |
| S | [Edit and delete skills](#s-edit-and-delete-skills) | Notes | **v1.8.0** | Small |
| H | [Skip a habit, for habits that allow it](#h-skip-a-habit) | Notes | **v1.8.0** | Medium (migration) |
| F1 | [Finances: make logging stick](#f1-make-logging-stick) | Using Finances | **v1.8.0** | Small |
| F2 | [Finances: varying income, the month in dollars, trends](#f2-after-three-weeks-of-real-entries) | Using Finances | v1.9.0, only after 3 weeks of real entries | Medium |

Ventures and Job sources moved from v1.7.0 to v1.8.0, next to F2.

**Re-planned 2026-12-02:** v1.6.0 shipped What's new only. K became v1.7.0; Gates waits in the Backlog until its targets are agreed. The January items moved from v1.7.0 to v1.8.0, and the February ones (F2, Ventures, Job sources) from v1.8.0 to v1.9.0. The decisions below keep their original version numbers.

## P. v1.5.3: Four Bugs

Small fixes with nothing new to learn, so a PATCH release. Built on its own branch, released right after v1.5.2 (the README).

### P1. Editing a routine event turns it into an Interview

The event form's **Type** list has Interview, Meeting, Event and Review, but no **Personal** and no **Deadline** (`apps/web/src/editors/planning.tsx`, the `ev-type` field). Two effects:

- Opening a Personal event (a meal, a study block) shows "Interview", because the browser falls back to the first option. Saving it stores `interview`.
- A brand-new event starts as Interview too.

A routine block saved this way then shows in the interview colour on the calendar, and looks more important than it is.

Fix: the list gets Personal and Deadline. A new event starts as Event. An existing event always keeps its type. A test opens each type and saves it unchanged.

Until v1.5.3 is out: avoid editing routine events, or set their type to Event when you do.

### P2. Moving an application back logs "Application submitted" again

On the Stage stepper, moving back to Applied logs a new **Application submitted** each time (`stageChangeActivity` in `apps/api/src/services/opportunity.service.ts`), so an opportunity moved back and forth collects several. Moving back also leaves `reachedStage` at the furthest stage, so a mis-click on Final round counts in the Funnel forever.

Fix:

- A backward move logs "Moved back: Screening → Applied" as a stage change, never as a new application, and doesn't touch the applied date.
- A backward move lowers `reachedStage` to the new stage. Going back is almost always correcting a mistake, so the Funnel should believe the correction.
- Undo keeps working as it does.

### P3. The month view hides tasks and deadlines behind routine

A day cell in Month view shows 3 entries and "+N more"; the week list shows 8. Entries are sorted by time, and untimed things (tasks, deadlines, milestones, renewals, book returns) sort **last**. A full weekday can have 7–9 timed routine items (meals, study blocks, work shifts), so tasks and deadlines never show in a month cell. That's the main reason browsing the calendar is hard.

Fix (cells only; the day panel keeps time order): order a cell by importance first, then time.

1. Exams, coursework, application deadlines, interviews, opportunity steps
2. Tasks, milestones, key dates, renewals, book returns
3. Classes, meetings, other events
4. Routine last: repeating Personal events and repeating work

### P4. An open wish or saving can't be deleted

The ⋯ menu of an open pot has no Delete; you have to "Don't want it any more" first, then Delete. That's how a wish can end up in the list twice. Fix: Delete in the open pot's menu too, with a confirmation that says what was set aside and that it goes back to "not planned".

## K. Edit and Delete Checkpoints

The language track shows the goal's milestones as checkpoints, but a milestone can only be added and passed: its date and title can't be changed, and it can't be deleted. Hop computes the checkpoint dates when the track is set up, and a learner's real gates (a course's end, a test date) often fall on other weeks.

This belongs in v1.7.0 because [Gates](2026-10-turkish-c1-measurement.md#gates) show each checkpoint's targets on its date. Gates on the wrong dates would be worse than no gates.

- Each checkpoint (and every milestone on a goal's page) gets Edit: title and date. Delete with confirmation. A passed one can be reopened.
- Acceptance: you can move the B1 checkpoint to another date from the Türkçe page, and Calendar, Goals and Today follow.

## C. A Calendar You Can Browse

What's in the way today, checked in the code:

- **Routine floods everything.** Repeating Personal events (meals, rest, study, free time) and repeating work appear on every day, in every view. The only filters are one-choice chips (Everything, Events and deadlines, Classes, Tasks), so "Events and deadlines" still shows every meal.
- **Important things hide** (fixed by P3 for the cells, but the day panel can still list 15 or more items in time order).
- **Events can't be found.** The search (`/`) covers tasks, courses, people and more, but not events.
- **Moving around is slow.** Previous and next only; no way to jump to a month, and no swipe on a phone.
- **Today's "Coming up" has the same problem** (already a Backlog row): it lists every routine block.

### Design

**Routine** is a repeating event of type Personal, or a repeating work task. No new field: with P1 fixed, Personal already means "part of my day, not an appointment". The type is labelled "Personal (routine)" in the form so that's clear.

- **Filters that combine**, as toggles: Tasks · Events · Classes · Deadlines and dates · Routine. Routine is **off** by default in Month and in the Week list, and on in the Timetable (that's where the shape of the day matters). The choice is remembered on each device. Plan → Agenda shares them, as it does now.
- **The day panel in groups**: Timed (in time order, routine folded into one line, "Routine · 7 blocks", that opens), Tasks, Deadlines and dates, Habits, Done.
- **Jump to a date**: the month title opens a month and year picker. Keys: `T` today, `←` `→` previous and next when the grid isn't focused. On a phone, swipe the grid left and right.
- **Events in search**: one result per event (the next occurrence for repeating ones). Picking it opens the Calendar on that day with the event open.
- **Today's "Coming up"** leaves out routine (closes that Backlog row).

Acceptance: on a full Monday in Month view, with default filters, the cell shows tasks and deadlines, no routine blocks. Searching "Study group" finds the meeting. A phone can swipe through months.

Not building: drag and drop to reschedule, multi-day events, a separate year view.

## R. Rejection in the Stage Panel

Rejection can come at any stage of applying, and the panel where applications are tracked should show it.

Rejection exists, but only inside ⋯ → "Close with outcome…", away from the Stage panel, and **Log activity** can't record "they emailed a rejection" at all (the type exists in the data, not in the dialog).

- Under the stepper, an **Ended** row: Rejected · I withdrew · No reply or expired (Accepted and Declined once at Offer). Each opens the close dialog with that outcome chosen, a date ("When did you hear?", today by default, never the future) and an optional note for feedback.
- The stepper then shows where it stopped, with a red ✗ on that stage: "Rejected after Screening, 12 Nov".
- **Log activity** gets "Rejection received" and "Offer received". Rejection received closes the opportunity as Rejected at its current stage (one step, with Undo).
- **Career list**: closed rows say how far they got ("Rejected after Screening").
- **Funnel**: a "Where it ended" line per stage (Applied: 2 rejected, 1 no reply; Screening: 1 rejected), so you can see where applications stall.

Acceptance: from an opportunity at Screening, one tap on Rejected plus Save closes it, the stepper and the list say "Rejected after Screening", and the Funnel counts it at Screening.

## S. Edit and Delete Skills

The skill drawer edits type, focus, "listed publicly", the bar and confidence, but **not the name or the layer**, and there's **no Delete** (the API has no route for it). So a skill filed under an old layer stays there, outside Hop's four layers (Foundations, Software engineering, AI engineering, Practices), and a duplicate can't be removed.

- The drawer gets **Name** and **Layer**. Layer is a choice of the four layers, plus any layer a skill already has, so old ones don't vanish before you move them.
- **Delete skill** at the bottom, with a confirmation that counts what's linked: "Docker has 2 pieces of evidence and 1 project. They stay; only the link to Docker goes." The API removes the skill and its id from evidence and projects in one transaction.
- **Park** stays the way to set a skill aside; Delete is for mistakes and duplicates.
- This closes the Backlog row "Skills polish: edit a skill's name and layer".

## H. Skip a Habit

Repeating work can be ticked done or skipped, but a habit can only be done or not. When a weekly match is cancelled or the gym is closed, the day counts as missed and Today warns "missed last time".

A Skip on every habit would be a mistake. Hop's habits follow "never zero twice", and each can have a minimum for a bad day: a 15-minute walk instead of the gym. A Skip button on a core daily practice would let a bad day look fine. So Skip is for the day a habit **can't happen at all**, and only on habits you allow it for.

- A habit gets **Can be skipped** (off by default). For example Gym, Volunteering or a weekend course; never a core daily practice such as Language practice or Morning reading.
- On such a habit's row, beside the tick: **Skip**, with an optional reason (cancelled, ill, travelling). Undo like every tick.
- A skipped day isn't missed: it leaves the habit's percentage, doesn't trigger "missed last time" and doesn't break "never zero twice". It shows as Skipped in the calendar's day panel and in reviews ("Gym: 3 done, 1 skipped, 0 missed"), the way repeating work already does.
- Skipping the same habit twice in a row shows in the weekly review, so skips can't quietly replace the habit.
- Data: `habit_completions.skipped` (like `task_completions.skipped`) and `habits.skippable`, both migrations that only add. Backups include both and still restore older ones.

## F. Finances

### Why logging comes first

Finances shipped in v1.5.0. Its whole loop rests on one habit: log a purchase, see what's safe to spend. If entries aren't logged, income isn't linked to a wallet and there's no exchange rate for a currency in use, every total is wrong, and charts or trends would be built on an empty ledger. So the order is:

1. **Set-up, no code:** income linked to its wallet, each wallet matched to its real balance, the month's rate for each currency in use, a budget on the categories that matter.
2. **F1 in v1.8.0**: the small changes that make logging a habit.
3. **F2 after 3 weeks of real entries**: built from what actually got in the way.

### F1. Make Logging Stick

- **A Log spending shortcut on the phone's home screen**: long-press the Hop icon → Log spending (PWA `shortcuts` in `manifest.webmanifest`, none today). It opens straight into the amount.
- **"Anything spent today?"** on Today's Finances card in the evening (from 20:00) when nothing is logged for the day, with **Log spending** and **Nothing today**. "Nothing today" records a no-spend day, so Hop can tell a quiet day from a forgotten one.
- **"Last logged 6 days ago"** on the card once 2 days pass with no entry and no "Nothing today".
- **"Plan your month" checks what really matters**: income linked to a wallet, every wallet matched in the last 30 days, a rate for each currency you use, a budget on every category you spent in last month. Each unmet one is a link that opens the right dialog.
- **A warning on a duplicate name** when you add a wish or saving.

### F2. After Three Weeks of Real Entries

To scope with real data, not now:

- **Income that varies**: a job paid by the hour. An expected amount, with what actually arrived each month, or hours × rate.
- **The month in dollars** beside lira (income, spent, saved). Where the lira loses value quickly (about 19% in a year), a month only compares with another in a steadier currency.
- **Where the money went**: each category against its average of the last 3 months.

### Not Building

| Idea | Why not |
| --- | --- |
| Bank sync, statement import, live rates | Same as the [Finance proposal](2026-10-finance.md#not-building): no outside services, no bank credentials. |
| Charts now | No data yet. Revisit in F2. |
| Push notifications to the phone | Hop has no push server. The Today prompt, the shortcut and an optional entry in Hop's own notifications ("Nothing logged for 2 days") do the job without one. |

## Decisions

Agreed 2026-11-18:

- Habit skip only on habits marked "Can be skipped", never on every habit.
- In Month view, routine (repeating Personal events and repeating work) is hidden by default; it stays on Today's Your day and in the Timetable.
- v1.5.3 right after the public mirror and the README (v1.5.2), then v1.6.0 (the language track's Gates and K), then v1.7.0 (C, R, S, H, F1).
- Ventures and Job sources move to v1.8.0, next to F2.

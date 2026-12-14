# Proposal: Read First, Quiet Applications, What's New, Steps by Day

Written 2026-12-02 in a planning chat. Sources: a list of requests kept in Hop's own Notes. Every finding below was checked against the code (v1.5.5). This is the hand-off to implementation chats: read the part you're building whole before changing code.

**Agreed 2026-12-02:** all five parts and their versions, as below. Re-planned the same day, after v1.6.0 shipped with W only: the January items moved from v1.7.0 to v1.8.0, and the February ones from v1.8.0 to v1.9.0. V1 and V2 then moved forward into v1.7.0.

**Added 2026-12-05:** M, what each career stage means, in v1.8.0 with R and Q. V3 and V4, habits and events that open to read, in v1.8.0 with H. U, suggestions for Hop, in v1.9.0.

| # | Change | Version | Size |
| --- | --- | --- | --- |
| W | [What's new inside Hop](#w-whats-new-inside-hop) | **v1.6.0**, released 2026-12-02 | Small |
| V1 | [A task opens to read, not to edit](#v1-a-task-opens-to-read) | **v1.7.0**, released 2026-12-04 | Medium |
| V2 | [A note opens to read, not to edit](#v2-a-note-opens-to-read) | **v1.7.0**, released 2026-12-04 | Small |
| V3 | [A habit opens to read](#v3-a-habit-opens-to-read) | **v1.8.0**, with [H](2026-11-notes-calendar-finances.md#h-skip-a-habit) | Small |
| V4 | [An event opens to read](#v4-an-event-opens-to-read) | **v1.8.0** | Small |
| Q | [Applications that go quiet](#q-applications-that-go-quiet) | **v1.8.0**, with [R](2026-11-notes-calendar-finances.md#r-rejection-in-the-stage-panel) | Small (migration) |
| M | [What each stage means](#m-what-each-stage-means) | **v1.8.0**, with R and Q | Small |
| U | [Suggestions for Hop](#u-suggestions-for-hop) | **v1.9.0** | Small (migration) |
| T | [Steps by day](#t-steps-by-day) | **v1.9.0** | Medium (migration) |

Also requested, and already planned without changes: [skip a habit](2026-11-notes-calendar-finances.md#h-skip-a-habit) (H, v1.8.0) on habits marked "Can be skipped".

V1 to V4 share one rule: **clicking something opens it to read; editing is a deliberate step.** They also share one small text renderer (see [Readable text](#readable-text)).

## W. What's New Inside Hop

Settings shows "Hop v1.5.5" in small print, and a Reload when the server has another version. Nowhere in the app says what a version changed, though `CHANGELOG.md` is written for the person using Hop ("what changed for you").

- **What's new** is a dialog listing each release from `CHANGELOG.md`, newest first: version, date, and its sections (Added, Changed, Fixed, Security…) with their lines. The version this device runs is marked "This device". `[Unreleased]` is never shown.
- The changelog is read **at build time** and bundled with the web app, the same way `vite.config.ts` already fills in the version. No API call, so it works offline. Parsing is a small pure function with tests; inline code shows as code, bold stays bold, and a link shows its text.
- **Where it opens:** the version line in Settings becomes a button. After an update, Today shows one line that can be dismissed: "Hop was updated to v1.6.0 · What's new". Each device remembers the last version it announced (browser storage; if storage fails, no line). On a device's first run nothing is announced.
- **When the server is newer than this device**, every screen says so in one line, "v1.6.1 is on the server · Reload", not only Settings. It's checked when the app loads and when it comes back into view, next to the existing health check. This closes the Backlog row "Update notice".

Acceptance: after an update and a reload, Today shows the line once; it opens What's new at the new version; the Settings version line opens the same dialog; it works with the server off; a test parses the real `CHANGELOG.md` and finds every released version and no `[Unreleased]`.

Not building: release notes from git history, notes in other languages, push notifications.

## V1. A Task Opens to Read

Clicking a task's title anywhere (Today, Your day, Plan, Calendar, Timetable, Goals) opens its **edit form**. So reading a task risks changing it, and for a repeating task the form edits the whole series, not the day that was clicked. A repeating block opened from Monday shows nothing about Monday.

Clicking a task's title opens a **task panel** instead, a drawer to read. Opened from a day (Today, Your day, a Calendar day, the Timetable), the panel is about **that day**. Opened from a list without a day (Plan, Goals), it's about the task as a whole.

- **Title**, with the tick for a one-off task.
- **A repeating task opened from a day** shows that occurrence: "Monday 7 Dec, 13:30–16:00", whether it's open, done or skipped, and Done and Skip with Undo, exactly as Your day does. Below it: "This week: 2 of 4 done" and the next occurrence.
- **A repeating task opened without a day** shows its next occurrence, its times ("Mon, Wed 13:30–16:00") and this week's count.
- **When and how much:** Do on, Due (overdue in red as in the rows), estimate, priority.
- **Description** as [readable text](#readable-text).
- **Linked to:** goal, course, opportunity, project, each opening its own page.
- **Footer:** **Edit** (pencil), Close, and the row's ⋯ actions (Delete, Finish the series, …). `E` opens Edit.
- Edit opens the existing task form; Save returns to the panel with the change.
- Still opening the form directly: New task, ⋯ → Edit, and the Edit button on Today's Next up, because they're already deliberate.
- The panel is a dialog with the task's title as its name; focus starts on the panel, not on a field.

Acceptance: clicking a repeating work block on Today shows today's occurrence with its time, and Done ticks only today's; nothing in the series changes without pressing Edit. Clicking a one-off task in Plan shows the panel; Edit, a change and Save return to the panel showing the change.

Not building: habits, events and classes keep their current behaviour for now; if this pattern works, they can follow later. (Habits and events follow in [V3](#v3-a-habit-opens-to-read) and [V4](#v4-an-event-opens-to-read), added 2026-12-05. Classes already open their course page.)

## V2. A Note Opens to Read

Clicking a note opens it in the edit drawer with the cursor in the text, so every note opens ready to be changed. Longer pieces of writing, such as a reflection on something seen that day, are uncomfortable to read in a text field. Text in right-to-left languages also has no direction set, so it lines up on the wrong side.

- Clicking a note (the Notes list, a course's notes, search) opens it **to read**: title, topics, course, added and edited dates, and the body as [readable text](#readable-text) at a comfortable width and size.
- **Edit** (pencil) turns the same drawer into today's form, with the cursor at the end of the text. Save returns to reading. Cancel returns to reading, and asks first if something changed. `E` opens Edit.
- The note's ⋯ actions are in the drawer too (Pin, Make it a task, Move to course, Delete).
- The form's title and text fields get `dir="auto"`, so right-to-left typing lines up right.
- New note still opens the form.
- Longer writing is a note with a topic, such as "Writing". No new kind of note.

Acceptance: opening a note shows no text field; a right-to-left paragraph lines up right while an English line in the same note lines up left; a link opens in a new tab; Edit, a change and Save show the new text in reading view.

Not building: full Markdown (headings, tables, images), a rich-text editor, an "articles" type, publishing notes.

### Readable Text

One small renderer, used by V1's description and V2's body:

- Paragraphs and line breaks as written.
- Lines starting with `-`, `*` or `•` become a bullet list; `1.` a numbered list.
- URLs become links that open in a new tab. `**bold**` is bold.
- Each paragraph and list item gets `dir="auto"`, so each line takes the direction of its own text.
- It builds React elements and never uses `innerHTML`.

## V3. A Habit Opens to Read

After V1, a repeating task on Your day opens to read, but a habit next to it still opens its **edit form**. So reading a habit risks changing it, and the form says nothing about the day it was clicked on. In Today's Habits and Plan → Habits, a habit's name can't be clicked at all; Edit is in its ⋯ menu.

Clicking a habit's name (Your day, Today's Habits, Plan → Habits, the Timetable, a Calendar day's Habits) opens a **habit panel** to read. Opened from a day, it's about that day.

- **That day:** its time ("Tue 18:00–19:30"), its target ("30 min") and how it went: Done, Minimum kept (with the amount), Some (with the amount), Not done yet, Missed, or Skipped ([H](2026-11-notes-calendar-finances.md#h-skip-a-habit)). A future day says Scheduled.
- **Today only:** the same actions as the row, with Undo: Done, Log how much, and Skip on a habit that can be skipped (H). Other days are read-only, as they are now.
- **The habit:** its days and times, target and minimum, the goal it supports (opens the goal), the last 7 days, and "3 of 4 days kept" over the last 4 weeks.
- **Footer:** **Edit** (pencil), Close, and ⋯ with Pause or Resume. `E` opens Edit. Edit opens the existing habit form; Save returns to the panel with the change.
- A habit that already opens a page of its own still opens that page.
- New habit and ⋯ → Edit habit still open the form.
- The panel is a dialog named after the habit; focus starts on the panel, not on a field.

Acceptance: clicking a timed habit on Your day shows today's time and state, and no form field. Done there ticks today, and Undo takes it back. Opened from an earlier day in the Calendar, the panel shows that day's state and no Done. Edit, a change and Save return to the panel showing the change.

Not building: ticking or logging a day other than today, a history chart.

## V4. An Event Opens to Read

Clicking an event of your own (Your day, Today's Coming up, a Calendar day, the Timetable) opens its **edit form**. An event linked to an application already opens that application, and a class opens its course; both stay as they are.

Clicking an event of your own opens an **event panel** to read:

- **Title and type** (Meeting, Interview, Deadline, Review, Personal, Other).
- **That day's date and time:** "Thu 10 Dec, 14:00–15:00". A repeating event also shows its pattern: "Every week: Tue 19:00, Sat 10:00".
- **Description** as [readable text](#readable-text).
- **Linked to:** goal, project, opportunity, each opening its own page.
- **A repeating event opened from a day** has **Skip this one** for that date, with Undo. Today, Skip this one is only inside the form.
- **Footer:** **Edit** (pencil), Close, and ⋯ with Delete, which asks first as it does now ("Delete every date of this event?" for a repeating one). `E` opens Edit. Edit opens the existing event form; Save returns to the panel with the change.
- New event still opens the form.

Acceptance: clicking a repeating event on a Calendar day shows that day's date and time, and no form field. Skip this one removes only that date, and Undo brings it back. Edit, a change and Save return to the panel showing the change.

Not building: changing a single date of a repeating event other than skipping it, people invited, reminders.

## Q. Applications That Go Quiet

The follow-up rule (Settings, default 10 quiet days) reminds about every waiting application, forever. Two problems:

- **Not every application deserves a follow-up.** For a mass posting or a program that never answers, the reminder costs time and gives nothing back.
- **Some never end.** The company doesn't answer, or the posting turns out fake or only there for marketing. Nothing in Hop helps decide when to stop waiting, so the list fills with applications that are over in all but name.

[R](2026-11-notes-calendar-finances.md#r-rejection-in-the-stage-panel) (v1.8.0) already adds an Ended row under the stepper with "No reply or expired". Q builds on it.

### Follow up only where it's worth it

- Each opportunity gets **Follow up on this one**, on by default, which keeps today's behaviour. It's in the opportunity form, and the Follow-up due banner gets "Don't follow up on this one".
- Off means no follow-up reminders for that opportunity.

### Hop offers to close, it never closes by itself

For a waiting application (Applied, Screening, Assessment, Final round) with no activity and no upcoming event:

- **Follow-up on:** after **2 follow-ups sent** with no reply, and another follow-up period without news, the banner becomes "No reply after 2 follow-ups and 34 days. Close as No reply?"
- **Follow-up off:** after **Give up after** quiet days (Settings, next to the follow-up rule, default 30), "No reply for 30 days. Close as No reply?"
- Two buttons: **Close as No reply** opens R's close dialog with No reply chosen; Save closes it at its current stage, with Undo. **Keep waiting** logs "Kept waiting" on the timeline, which restarts the clock.
- These count in Career's Needs attention, like Follow-up due does now.
- Replies can come late, so nothing closes without the tap.

### A reason when it ends without an answer

- Closing as No reply or expired asks why: **No reply** · **Looked fake or marketing** · **Position filled or deadline passed**. It's a reason, not a new stage.
- The Career list shows it ("No reply after Applied", "Looked fake after Applied"). R's "Where it ended" and the by-source rates count it, so a source that keeps giving fake postings stands out: "Globex careers page: 4 applied, 2 looked fake".
- Reopening an opportunity clears its reason.

### Data

- `opportunities.follow_up` (boolean, default true) and `opportunities.closed_reason` (nullable: `no_reply`, `fake`, `filled`). Both migrations only add.
- `giveUpDays` in settings, default 30, next to `followUpDays`.
- Backups include all three and still restore older backups.

Acceptance:

1. An application at Applied with follow-up off never shows Follow-up due. After 30 quiet days it shows "Close as No reply?"; one tap and Save close it, and the list says "No reply after Applied".
2. With follow-up on, two "Follow-up sent" entries and another quiet period show the same offer.
3. Keep waiting hides the offer for another period and appears on the timeline.
4. Closing as "Looked fake or marketing" shows in the by-source rates.

Not building: closing automatically, detecting fake postings, a "fake" stage, blocking an organisation.

## M. What Each Stage Means

An opportunity's Stage panel shows nine names (Saved, Interested, Preparing, Applied, Screening, Interview, Assessment, Final round, Offer) and nothing about what they mean. Some are clear; others aren't. Screening is the first one people ask about: it isn't obvious that it means the company has replied, or how it differs from an interview. Choosing the wrong stage also skews the Funnel, which counts Screening as "Got a response".

- **The current stage, explained.** Under the stepper, one line says what the current stage means: "Screening: they replied. A first check by a recruiter or HR, such as a short call or a few questions, before the real interview." Moving the opportunity to another stage changes the line.
- **All stages, on request.** Under that line, **What do the stages mean?** opens a list in place: the nine stages in stepper order, one line each, and below them "Not every application goes through every stage. Skip the ones that don't happen. Any stage can end: use Ended." Pressing it again closes the list. It's a disclosure in the panel, not a dialog, so it works the same way on a phone.
- **Hover on a computer.** Each stage in the stepper shows its meaning when hovered.
- **A closed opportunity** shows R's "Rejected after Screening" line instead of the current-stage line. The list can still be opened.
- The text is in one list next to the stage names, so the line, the list and the hover always say the same thing.

| Stage | Meaning |
| --- | --- |
| Saved | Kept to look at later. You haven't decided yet. |
| Interested | You want to apply. |
| Preparing | Getting your CV, cover letter or portfolio ready for this one. |
| Applied | Sent. Waiting for any reply. |
| Screening | They replied. A first check by a recruiter or HR, such as a short call or a few questions, before the real interview. |
| Interview | A real interview with the team or the hiring manager. |
| Assessment | A test or task: an online test, a take-home project or a case study. |
| Final round | The last interview or conversation before they decide. |
| Offer | They offered you the position. |

Acceptance:

1. An opportunity at Screening shows the Screening line under the stepper. Moving it to Interview shows the Interview line.
2. What do the stages mean? lists all nine stages in stepper order, each with its line, and closes again. At phone width (375 px) it fits without scrolling sideways.
3. A closed opportunity shows how it ended, not a current-stage line.
4. Hovering a stage on a computer shows its meaning.
5. A test checks that every stage in the stepper has a meaning.

Not building: renaming or reordering stages, custom stages, stages that differ by company. The Funnel counts by position, and Assessment sits after Interview, so an application that went from Applied to Assessment counts as Interviewed. That's a separate decision in the Backlog.

## U. Suggestions for Hop

Ideas for improving Hop, and things found broken while using it, end up in one long note. A note has no status for each item, so nothing shows which ideas were planned, which shipped and which were dropped, and items disappear when the note is tidied.

- **Suggestions for Hop** is a list in Settings, next to What's new. Quick add (+) gets **Suggestion for Hop**, so adding one takes two taps from any screen.
- A suggestion has one line, optional detail (shown as [readable text](#readable-text)), a kind (**Idea** or **Something's broken**) and the date it was added.
- **Status:** New → Planned (with a version, such as "v1.9.0") → Shipped; or Not doing, with a reason. The list is grouped by status, New first. A shipped suggestion links to its version in What's new.
- **Copy open suggestions** copies the New and Planned ones as a list (kind, line, detail, date), ready to paste into a planning conversation.
- Search finds suggestions.
- **Data:** a `suggestions` table (title, detail, kind, status, version, reason, created and updated). The migration only adds. Backups include it and still restore older backups.

Acceptance:

1. From Today, + → Suggestion for Hop, a line and Save adds it as New, and Settings → Suggestions for Hop shows it.
2. Setting it to Planned with v1.9.0 and later to Shipped shows a link that opens What's new at v1.9.0.
3. Copy open suggestions puts the New and Planned ones on the clipboard as a list.
4. A backup made before this version still restores.

Not building: sending suggestions anywhere (they stay on your own server), GitHub issues, voting, screenshots, statuses that change by themselves when a version ships.

## T. Steps by Day

A repeating block often has a different job each week: a Sunday "Study group prep" block is chapter 4 this week and the slides next week. A bigger one-off task gets done over several days. Hop has no way to say what belongs to which day, so the details sit in the description, and V1's panel can't show what's for the day it was opened on.

- A task can have **steps**: one level of smaller tasks inside it. A step has a title, an optional Do on date and a tick. It takes its parent's goal, course, project and opportunity.
- **In the task panel (V1)**, a Steps section in groups: **For this day** (Do on is the panel's day; for a repeating task, the occurrence's date), **Carried over** (open, dated earlier), **Later**, **No date**. Each can be ticked. "Add a step" is inline, with Do on filled in from the panel's day.
- **On Today and Your day**, when the parent is on that day (a repeating block today, or a one-off task scheduled today), its steps for the day show inside it ("Steps today: 1 of 2"), not as separate rows. A step whose parent isn't on that day shows as an ordinary task labelled "Part of Study group prep".
- Plan shows steps under their parent. Search finds them.
- Finishing a one-off task with open steps asks: "2 steps are still open. Finish them too?" Deleting a task deletes its steps, the confirmation counts them, and Undo brings all back. Finishing a repeating series leaves its open steps open.
- A step can't have steps, and a repeating task can't be a step.
- **Data:** `tasks.parent_id` (nullable; the migration only adds). The API rejects a second level. Backups include it and still restore older backups.

Acceptance: adding "Read chapter 4" for 13 Dec to a repeating Sunday "Study group prep" block shows it in that Sunday's panel and on that day's block, not on the next Sunday; left undone, it shows under Carried over on the next one. A one-off "Portfolio site" task with steps on Tuesday and Thursday shows the Tuesday step under For this day when opened from Tuesday.

Not building: nested steps, dependencies between steps, a Gantt view, steps that repeat on their own.

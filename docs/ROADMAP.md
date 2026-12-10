# Roadmap

What gets built next, and in which version. The long-term vision is in the [product specification](HOP_PRODUCT_SPEC.md); this file is the short list of what is actually planned. What has shipped is in the [changelog](../CHANGELOG.md).

How it works (details in [Development](DEVELOPMENT.md#versions-and-releases)):

- **Only items under Next get built.**
- A request is discussed first. It gets a type, a scope, acceptance criteria and a version, and only then lands here.
- Ideas that come up while a version is being built go to the Backlog, unless we agree to pull them into Next.
- After a release, its items leave this file and the first version under Later becomes Next.
- Versions set the order, not dates. The next one starts as soon as the one before it is released.

## Next: v1.8.0

What's agreed and ready to build: a calendar you can browse, applications that end properly (rejected, or quiet with no reply) and stages that explain themselves, skills you can edit, habits you can skip, habits and events that open to read, and finance logging that sticks.

| Item | Type | Spec | Status |
| --- | --- | --- | --- |
| A calendar you can browse: routine hidden by default, filters that combine, events in search, jump to a date, swipe on a phone; Today's "Coming up" without routine | feat | [C](proposals/2026-11-notes-calendar-finances.md#c-a-calendar-you-can-browse) | Agreed 2026-11-18 |
| Rejection in the Stage panel and in Log activity, and where applications ended in the Funnel | feat | [R](proposals/2026-11-notes-calendar-finances.md#r-rejection-in-the-stage-panel) | Agreed 2026-11-18 |
| Edit a skill's name and layer; delete a skill | feat | [S](proposals/2026-11-notes-calendar-finances.md#s-edit-and-delete-skills) | Agreed 2026-11-18 |
| Skip a habit's day, on habits marked "Can be skipped" | feat | [H](proposals/2026-11-notes-calendar-finances.md#h-skip-a-habit) | Agreed 2026-11-18 |
| Habits and events open to read: a panel about the day they were opened from, with Edit as a button; Done, Log and Skip for today on a habit; Skip this one on a repeating event | feat | [V3](proposals/2026-12-view-first.md#v3-a-habit-opens-to-read) and [V4](proposals/2026-12-view-first.md#v4-an-event-opens-to-read), built with H | Agreed 2026-12-05 |
| Finances: make logging stick (a home-screen shortcut, "Anything spent today?", "Last logged", setup checks that matter) | feat | [F1](proposals/2026-11-notes-calendar-finances.md#f1-make-logging-stick). Scope may change after a check of how logging is going. | Agreed 2026-11-18 |
| Applications that go quiet: follow-ups only where wanted, an offer to close as No reply, and a reason (no reply, looked fake, filled) | feat | [Q](proposals/2026-12-view-first.md#q-applications-that-go-quiet), built with R | Agreed 2026-12-02 |
| What each stage means: a line under the stepper for the current stage, "What do the stages mean?", and the meaning on hover | feat | [M](proposals/2026-12-view-first.md#m-what-each-stage-means), built with R and Q | Agreed 2026-12-05 |

## Later

| Version | Item | Type | Spec |
| --- | --- | --- | --- |
| v1.9.0 | Finances: income that varies, the month in dollars, where the money went | feat | [F2](proposals/2026-11-notes-calendar-finances.md#f2-after-three-weeks-of-real-entries). Scoped only after 3 weeks of real entries. |
| v1.9.0 | Steps by day: a task holds small steps with their own dates, shown in the panel and on the day they belong to | feat | [T](proposals/2026-12-view-first.md#t-steps-by-day) (agreed 2026-12-02) |
| v1.9.0 | Suggestions for Hop: ideas and problems with Hop in a list of their own, in Settings and Quick add, each New, Planned, Shipped or Not doing, and a copy for planning | feat | [U](proposals/2026-12-view-first.md#u-suggestions-for-hop) (agreed 2026-12-05) |
| v1.9.0 | Did it happen: classes marked attended, missed or no class (absences counted from them), events marked attended or not with key points and actions that become tasks, both in the weekly review | feat | [A](proposals/2026-12-did-it-happen.md#a-did-it-happen-classes-and-events), after V4 (agreed 2026-12-09) |
| v1.9.0 | A reading habit and its book: the habit shows its book, ticking it opens Log pages, and finishing a book offers the next one | feat | [B](proposals/2026-12-did-it-happen.md#b-a-reading-habit-and-its-book) (agreed 2026-12-09) |
| v1.10.0 | Ventures and project editing: Career or Venture, a progress log, a drawer that edits every field (moved from v1.7.0 on 2026-11-18, and from v1.9.0 on 2026-12-09) | feat | [Hop proposal D](proposals/2026-10-hop-improvements.md#d-ventures-and-project-editing) |
| v1.10.0 | Job sources in Career: career sites to check every few weeks (moved from v1.9.0 on 2026-12-09) | feat | [Hop proposal E](proposals/2026-10-hop-improvements.md#e-job-sources) |

## Backlog

Not assigned to a version. Each one needs a conversation before it moves up.

| Item | Type | Notes |
| --- | --- | --- |
| Gates: each checkpoint's targets with ✓/✗, and a confirmation before passing with unmet targets | feat | [Türkçe proposal A](proposals/2026-10-turkish-c1-measurement.md#gates). Moved out of v1.7.0 on 2026-12-02 so it doesn't hold the rest back; it gets its own version once its targets are agreed. Checkpoint editing, which it needed, shipped in v1.7.0. |
| A method for each goal, and results next to effort: a Methods page, a result measure on a goal beside its effort, then a method for each kind of goal | feat | [Methods proposal](proposals/2026-12-methods.md). Headlines agreed 2026-12-05; details waiting for review. Proposed: the Methods page right after review, results next to effort in v1.10.0, kinds of goal after 8 weeks of values. |
| Score targets for mock exams | feat | [Türkçe proposal D](proposals/2026-10-turkish-c1-measurement.md#d-score-targets). Moved from v1.6.0 on 2026-12-02; its scope still needs agreeing. Proposed on 2026-12-05 to become part of [results next to effort](proposals/2026-12-methods.md#2-results-next-to-effort). |
| Error log: mistakes by category, recurring ones on Today, Anki export | feat | [Türkçe proposal B](proposals/2026-10-turkish-c1-measurement.md#b-error-log). Moved from v1.6.0 on 2026-12-02; its scope still needs agreeing. |
| Market check: sample job postings and compare them with your skills | feat | [Proposal C](proposals/2026-10-skills-and-branding.md#c-market-check). Waits until you've done one sample by hand. |
| Portfolio export for nhussein.io | feat | [Proposal D](proposals/2026-10-skills-and-branding.md#d-portfolio-export). Maybe 2027. |
| Calendar feed (ICS) to subscribe to from a phone's calendar app | feat | |
| The root `.env` is ignored by `yarn dev` and `yarn start` | fix | `dotenv` reads `.env` from `apps/api`, the API's working directory. Fixing it changes which database development uses. |
| Skills polish: line up the parked table with the main one; make a skill and the six evidence kinds fit a phone | fix | Found while testing proven skills. Editing a skill's name and layer is in v1.8.0 ([S](proposals/2026-11-notes-calendar-finances.md#s-edit-and-delete-skills)). |
| Decide: should finishing a block-day step's task also tick its habit? | feat | Today, block-day step. Today they're separate. |
| Evidence editor: stay in the skill drawer after saving, add a search to the skill picker, and use one scrollbar | fix | Found while testing v1.1.0. |
| Block-day step: a long task title wraps onto two lines on a wide screen | fix | Found while testing v1.1.0. |
| "Add a habit" on a goal's page should pre-select that goal | fix | |
| A brand-new habit shows "0% of the last 4 weeks" | fix | Count only the days since it was created. |
| Weekly Türkçe review in Hop | feat | [Proposal E](proposals/2026-10-turkish-c1-measurement.md#e-weekly-türkçe-review). Not built yet. |
| Skill checks on a phone: each area takes four lines; a compact layout | fix | Found while testing v1.2.0. |
| Offline write queue: tick habits, complete tasks and quick-add while the server is off, and sync later | feat | About two days of work. Full offline sync was advised against. |
| Goals without a target date: the goal form requires one, though the model allows none | fix | Found 2026-10-23. A long-term goal has to be given a placeholder date. |
| Goal priority can't be set or changed anywhere in the UI | fix | Every goal shows Medium. |
| Decide: should "New task" pre-fill "Do on" with today? | fix | It does on every Plan filter, "No date" included. Tasks meant to be undated get scheduled for today without anyone noticing. Either leave it empty, or make the pre-fill obvious. |
| Decide: should a Must due tomorrow come before a High task for today in "Next up"? | fix | Today can put a short High task ahead of an assignment due the next day. |
| Citations and references, in your own method (not Zotero) | feat | [Hop proposal G](proposals/2026-10-hop-improvements.md#g-citations-and-references). Needs a conversation about your method first; the questions are in the proposal. |
| Long dialogs scroll in two places, so buttons move under the pointer | fix | Seen in Save a find and Add course while testing v1.3.0; the evidence editor item above is the same problem. One scrollbar for every dialog. |
| "Next: Weekend course sunday at 10:00" on Today's Classes | fix | Should read "on Sunday at 10:00". Found testing v1.3.0. |
| Course form: hide İTÜ-only parts (final eligibility, VF) for other providers | fix | Found testing v1.3.0. The clock icon overlapping the end time is fixed in v1.4.0. |
| Courses from TÖMER or another provider live under İTÜ → Courses, labelled "This term" | fix | Decide where non-İTÜ courses belong. Found testing v1.3.0. |
| Course class days stop at Saturday: no Sunday in the day picker, though the API accepts it | fix | A weekend course that meets on Sundays can't be added as a course from the form. Found 2026-10-27. |
| A course you're taking with no dates and no term shows its classes every week, forever | fix | A course with no term and no dates puts its class on every Monday and on Today's "Next". Proposal C expects a hint, not endless classes. |
| Habit form: changing "Counted in" keeps the old number | fix | Minutes → pages turned "30 min" into "30 pages"; minutes → times into "30 times". Suggest resetting to the unit's usual default, or asking. |
| Plan → Habits shows a habit's minimum only on days it's scheduled | fix | A habit with a minimum shows only its target on the days it isn't scheduled. |
| "Timeline only" habits: meals, travel and free time show in Your day and the Timetable but don't count as habits or trigger "missed last time" | feat | Found testing v1.4.0: entered as ordinary habits they count in Today's Habits total and warn when not ticked. Until then, leave them out of Hop's habits. |
| Your day's "to go" counts done and skipped blocks | fix | Found testing v1.4.0: "12 blocks, 12 to go" after ticking the first. |
| A toast's Undo can't be pressed while a dialog is open | fix | Found testing v1.7.0: toasts sit under an open dialog or panel, so Undo after ticking a day in a task's panel only works once the panel is closed. |
| Reopening a passed Türkçe checkpoint leaves the level and the goal's criterion as they are | fix | Found testing v1.7.0: Finished it moves the level on and ticks the criterion; Reopen undoes neither. Decide whether it should. |
| Growth → Milestones has no edit or delete | fix | Found testing v1.7.0: checkpoints and a goal's milestones have them; the Growth timeline doesn't. |
| A checkpoint dated today reads "In 0 days" | fix | Found testing v1.7.0 on the Türkçe road. Should read "Today". |
| Undo after deleting a task can't bring back its id, its creation date, or when a finished task was done | fix | Found testing v1.7.0: a Radar find converted to the task loses its link, a repeating task's earlier days stay hidden, and a finished task reads "done today". Options: a server-side restore that keeps the id and dates (likely a migration, such as a soft delete), or deleting only after the Undo toast has gone. |
| The Funnel counts an application that skipped the interview as Interviewed | fix | Found 2026-12-05 while planning [M](proposals/2026-12-view-first.md#m-what-each-stage-means): stages are counted by position, and Assessment sits after Interview, so Applied → Assessment counts as an interview. Decide: move Assessment before Interview, or count only the stages an application actually went through. |
| The Settings menu is squeezed on a medium-width window | fix | Found 2026-12-09: between 700 and 1099 px wide, the rule that shrinks the collapsed sidebar's items to 48 px (`.nav-item` in `layout.css`) also applies to the Settings menu, so its labels wrap over two or three lines, the icons don't line up, and the highlight is cut short. Scope the rule to the sidebar (`.sidebar .nav-item`). |

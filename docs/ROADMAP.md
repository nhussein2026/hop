# Roadmap

What gets built next, and in which version. The long-term vision is in the [product specification](HOP_PRODUCT_SPEC.md); this file is the short list of what is actually planned. What has shipped is in the [changelog](../CHANGELOG.md).

How it works (details in [Development](DEVELOPMENT.md#versions-and-releases)):

- **Only items under Next get built.**
- A request is discussed first. It gets a type, a scope, acceptance criteria and a version, and only then lands here.
- Ideas that come up while a version is being built go to the Backlog, unless we agree to pull them into Next.
- After a release, its items leave this file and the first version under Later becomes Next.

## Next: v1.5.1 (public mirror)

Nothing changes in how Hop works. This version prepares the repository to be published.

| Item | Type | Spec | Status |
| --- | --- | --- | --- |
| The guard (`yarn guard`): refuses private terms, secrets, email addresses and machine details in every published file, before AI tools write a file, on commit and push, in CI and before a release, with tests and canaries that prove it | chore | [ADR 0003](ADR/0003-private-source-public-mirror.md) | Agreed 2026-11-18 |
| Fictional data in every test, example and UI hint | test | [Privacy rules](PRIVACY_RULES.md) | Agreed 2026-11-18 |
| Privacy rules for building Hop, with or without AI: `docs/PRIVACY_RULES.md`, `AGENTS.md`, `CLAUDE.md` | docs | [Privacy rules](PRIVACY_RULES.md) | Agreed 2026-11-18 |
| Each proposal split into a public design and private context | docs | [Privacy rules](PRIVACY_RULES.md#docs-and-proposals) | Agreed 2026-11-18 |
| `yarn mirror`: publish each release to a public repository, from an include list, after the guard and a review; it never pushes | chore | [ADR 0003](ADR/0003-private-source-public-mirror.md) | Agreed 2026-11-18 |
| CI: tests and typecheck on every push; the guard on every push and pull request to the private repository | ci | [ADR 0003](ADR/0003-private-source-public-mirror.md) | Agreed 2026-11-18 |

## Next after it: v1.5.2 (four fixes)

Found on 2026-11-18 while checking the notes. Built on its own branch while v1.5.1 is prepared, and released right after it, because v1.5.1 changes nothing in how Hop works.

| Item | Type | Spec | Status |
| --- | --- | --- | --- |
| Event form: Type has Personal and Deadline, a new event starts as Event, and editing keeps the event's type (today saving a Personal event turns it into an Interview) | fix | [P1](proposals/2026-11-notes-calendar-finances.md#p1-editing-a-routine-event-turns-it-into-an-interview) | Agreed 2026-11-18 |
| Moving an opportunity back to Applied logs a stage change, not a new application, and lowers how far it got in the Funnel | fix | [P2](proposals/2026-11-notes-calendar-finances.md#p2-moving-an-application-back-logs-application-submitted-again) | Agreed 2026-11-18 |
| Calendar day cells show deadlines and tasks before routine | fix | [P3](proposals/2026-11-notes-calendar-finances.md#p3-the-month-view-hides-tasks-and-deadlines-behind-routine) | Agreed 2026-11-18 |
| Delete an open wish or saving, with a confirmation | fix | [P4](proposals/2026-11-notes-calendar-finances.md#p4-an-open-wish-or-saving-cant-be-deleted) | Agreed 2026-11-18 |

## Later

| Version | Item | Type | Spec |
| --- | --- | --- | --- |
| v1.6.0 (by mid-Dec; scope to agree) | Gates: each checkpoint's targets with ✓/✗, and a confirmation before passing with unmet targets | feat | [Türkçe proposal A](proposals/2026-10-turkish-c1-measurement.md#gates) |
| v1.6.0 | Score targets for mock exams | feat | [Türkçe proposal D](proposals/2026-10-turkish-c1-measurement.md#d-score-targets) |
| v1.6.0 | Error log: mistakes by category, recurring ones on Today, Anki export (moved from v1.3.0 on 2026-10-24) | feat | [Türkçe proposal B](proposals/2026-10-turkish-c1-measurement.md#b-error-log) |
| v1.6.0 | Edit and delete checkpoints (title and date), so each checkpoint sits on its real gate week (agreed 2026-11-18) | feat | [K](proposals/2026-11-notes-calendar-finances.md#k-edit-and-delete-checkpoints). Gates need the right dates. |
| v1.7.0 (January) | A calendar you can browse: routine hidden by default, filters that combine, events in search, jump to a date, swipe on a phone; Today's "Coming up" without routine | feat | [C](proposals/2026-11-notes-calendar-finances.md#c-a-calendar-you-can-browse) |
| v1.7.0 | Rejection in the Stage panel and in Log activity, and where applications ended in the Funnel | feat | [R](proposals/2026-11-notes-calendar-finances.md#r-rejection-in-the-stage-panel) |
| v1.7.0 | Edit a skill's name and layer; delete a skill | feat | [S](proposals/2026-11-notes-calendar-finances.md#s-edit-and-delete-skills) |
| v1.7.0 | Skip a habit's day, on habits marked "Can be skipped" | feat | [H](proposals/2026-11-notes-calendar-finances.md#h-skip-a-habit) |
| v1.7.0 | Finances: make logging stick (a home-screen shortcut, "Anything spent today?", "Last logged", setup checks that matter) | feat | [F1](proposals/2026-11-notes-calendar-finances.md#f1-make-logging-stick). Scope may change after a check of how logging is going. |
| v1.8.0 (February) | Finances: income that varies, the month in dollars, where the money went | feat | [F2](proposals/2026-11-notes-calendar-finances.md#f2-after-three-weeks-of-real-entries). Scoped only after 3 weeks of real entries. |
| v1.8.0 | Ventures and project editing: Career or Venture, a progress log, a drawer that edits every field (moved from v1.7.0 on 2026-11-18) | feat | [Hop proposal D](proposals/2026-10-hop-improvements.md#d-ventures-and-project-editing) |
| v1.8.0 | Job sources in Career: career sites to check every few weeks | feat | [Hop proposal E](proposals/2026-10-hop-improvements.md#e-job-sources) |

## Backlog

Not assigned to a version. Each one needs a conversation before it moves up.

| Item | Type | Notes |
| --- | --- | --- |
| Update notice: when the server has a newer version than this device, say so on every screen, not only in Settings | feat | Settings already shows both versions and a Reload. |
| Market check: sample job postings and compare them with your skills | feat | [Proposal C](proposals/2026-10-skills-and-branding.md#c-market-check). Waits until you've done one sample by hand. |
| Portfolio export for nhussein.io | feat | [Proposal D](proposals/2026-10-skills-and-branding.md#d-portfolio-export). Maybe 2027. |
| Calendar feed (ICS) to subscribe to from a phone's calendar app | feat | |
| The root `.env` is ignored by `yarn dev` and `yarn start` | fix | `dotenv` reads `.env` from `apps/api`, the API's working directory. Fixing it changes which database development uses. |
| Skills polish: line up the parked table with the main one; make a skill and the six evidence kinds fit a phone | fix | Found while testing proven skills. Editing a skill's name and layer moved to v1.7.0 on 2026-11-18. |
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

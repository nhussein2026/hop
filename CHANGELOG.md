# Changelog

Every release of Hop, newest first. Entries say what changed for you, not how the code changed.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html), with MAJOR, MINOR and PATCH defined for Hop in [Development](docs/DEVELOPMENT.md#versions-and-releases).

## [Unreleased]

## [1.8.0] - 2026-12-09

### Added

- A habit can be marked **Can be skipped** (off by default), for days it can't happen at all: a cancelled session, a closed gym. Its row then has Skip beside the tick (Skip today on Your day), with an optional reason such as Cancelled, Ill or Travelling, and Undo. A skipped day isn't missed: it leaves the habit's percentage, doesn't count toward "missed last time", and shows as Skipped in the last seven days, the calendar's day panel and the habit panel.
- Weekly and monthly reviews list each habit that can be skipped, or was: "Gym: 3 done, 1 skipped, 0 missed". Skipping the same habit twice or more in a row is called out.

### Changed

- Clicking a habit's name opens it to read, not to edit: Your day, Today's Habits, Plan → Habits, a goal's page, the Timetable and a Calendar day's Habits. The panel is about the day it was opened from: that day's time, target and how it went (Done, Minimum kept, Some, Not done yet, Missed, Skipped or Scheduled). Today it has Done, Log how much and Skip, each with Undo; other days are read-only. Below: its days and times, target and minimum, the last four weeks, the last seven days and the goal it supports. Edit (or `E`) opens the form and Save comes back to the panel; Pause and Resume are in its ⋯ menu. New habit and ⋯ → Edit habit still open the form, and a habit with a page of its own, such as the language track's, still opens that page.
- Clicking an event of your own opens it to read: Your day, Today's Coming up, a Calendar day and the Timetable. It shows its type, that day's date and time, its weekly times if it repeats, its notes with lists, links and bold, and what it's linked to. A repeating event opened from a day has Skip this one for that date, with Undo. Edit (or `E`) opens the form and Save comes back to the panel; Delete is in its ⋯ menu and asks first. An event linked to an application still opens the application. Items in Today's Coming up open too, the way they do in the Calendar.

## [1.7.0] - 2026-12-04

### Added

- Checkpoints on the Türkçe page, and milestones on a goal's page, can be edited (title and date) and deleted from their ⋯ menu. Deleting asks first. A passed one can be reopened. Calendar, Goals and Today follow the new date.

### Changed

- Clicking a task opens it to read, not to edit: its dates, estimate, priority, notes and what it's linked to, with Edit as a button (or press `E`). Opened from a day (Today, Your day, a Calendar day, the Timetable), a repeating task shows that day's times with Done and Skip for that day only, this week's count and the next day it happens. New task, ⋯ → Edit and the Edit button in Next up still open the form.
- Clicking a note opens it to read: its topics, course, dates and text, with lists, links and bold shown as such, and each line lined up by its own language, so right-to-left text sits on the right. Edit (or `E`) turns the drawer into the form; Save and Cancel go back to reading, and Cancel asks first if you changed something. Pin, Make it a task, Move to course and Delete are in its ⋯ menu. ⋯ → Edit note in the Library still opens the form, and Save or Cancel closes it.
- Note titles and text line up right while you type in a right-to-left language.

### Fixed

- Escape with a ⋯ menu open inside a panel, such as a book's, closes just the menu. Before, it closed the whole panel.
- Next up on Today shows a task's notes formatted, with their lists, links and bold, and keeps them to five lines. Before, it showed the raw text run together.
- Undo after deleting a repeating task brings it back repeating, with its times and the days ticked or skipped from today on. Before, it came back as a one-off task.

## [1.6.0] - 2026-12-02

### Added

- **What's new**: Hop shows what each version changed, newest first, with the version this device runs marked. Open it from the version line in Settings. After an update, Today says "Hop was updated to …" once, with a link to it. It works offline too.

### Changed

- When the server has a newer version of Hop than this device, every screen says so, with a Reload. Before, only Settings did. Hop checks when it opens and when you come back to it.

## [1.5.5] - 2026-12-01

### Fixed

- The off-site backup no longer stops for good after a run is interrupted: each run first clears locks left by runs that ended, never one still running. Before, one stale lock made every later run fail without anyone noticing.
- Hop now shows how the off-site backup is going. Settings → Backup and export shows the last copy, or why the last run failed. Today's Needs attention and the notifications warn when a run fails, or when there's been no copy for 48 hours while Hop has been running for at least 2. To turn it on, add `OFFSITE_STATUS_FILE` to `/etc/hop/hop.env` (see `deploy/hop.env.example`).

## [1.5.4] - 2026-11-30

### Fixed

- Dependencies with known security issues are updated, so a very large list in a signed-in request can no longer make the server run out of memory. The build and development tools are on fixed versions too.

## [1.5.3] - 2026-11-30

### Fixed

- Editing a Personal or Deadline event keeps its type. Before, saving one turned it into an Interview. The event form now lists every type, and a new event starts as Event.
- Moving an opportunity back a stage, such as from Screening to Applied, is logged as "Moved back", not as a new application, and keeps its applied date. The Funnel now counts how far it really got. Undo puts everything back as it was.
- Calendar day cells show deadlines, exams, interviews and tasks before classes and meetings, and repeating routine last, so the few lines a cell has go to what matters. The day panel still lists the day in time order.
- An open wish or saving can be deleted from its ⋯ menu. The confirmation says what was set aside for it and that its monthly amount goes back to Not planned yet.
- `yarn mirror publish` prints a `gh release create` command that works: it runs in the public clone, because `gh` reads a tag's notes only there.
- Release tags keep the changelog's headings (Added, Changed, Fixed), so release pages show them too.

## [1.5.2] - 2026-11-28

### Added

- The README follows a standard layout: overview, project journey and facts, status, technologies, how to run, structure, key concepts (including how Hop is built, from proposal to release, and the guard), limitations, documentation and security.

## [1.5.1] - 2026-11-25

### Added

- **The guard** (`yarn guard`) checks every file that would be published for private terms, secrets, email addresses, local paths, network addresses and card-shaped numbers. It runs before Claude Code writes a file and on every commit and push (`yarn setup-hooks` installs the git hooks), and `yarn guard self-test` proves it refuses every term and shape it should.
- **Privacy rules** for building Hop, with or without AI tools: `docs/PRIVACY_RULES.md`, which every guard refusal points to, and `AGENTS.md` and `CLAUDE.md`, the instructions AI coding tools read first.
- Public versions of the design proposals in `docs/proposals/`, with the same sections and made-up examples, so the roadmap's links work in the public repository.
- The guard refuses a link into the private folder, so a published file can't point to something that isn't there.
- [ADR 0003](docs/ADR/0003-private-source-public-mirror.md) on the private source and the public mirror, a "Privacy and the Public Mirror" section in Development, and an "About this repository" section in the README.
- An MIT license.
- **`yarn mirror`** builds the public tree of a release from its tag and publishes it to a local clone of the public repository after you confirm: one commit and tag per release, as a GitHub noreply address. It refuses anything the guard refuses and never pushes. The clone's pre-push hook runs the guard on every commit pushed from it.
- `yarn release` runs the guard and its self-test before tagging, and warns when the git hooks aren't installed.
- CI: tests and typecheck on every push and pull request; in the private repository, also the guard, its self-test and a build of the public tree. Node 22.22.1 is set in `.nvmrc`.

### Changed

- The original design proposals moved to a private folder that is never published.
- Examples in the changelog use made-up jobs and times.
- Each release in the changelog links to its release page. The links to 1.0.0–1.5.0 are gone, because those releases are never public.
- `yarn guard tree` judges a commit by the include list and exceptions committed in it, so an uncommitted change can't let a commit through.
- Tests, placeholders, hints and code comments use a made-up set of jobs, people, places, money and times (listed in `docs/PRIVACY_RULES.md`).
- In Accounts, "Password kept in" starts as "Password manager", and the hints in Notes and Accounts no longer name a product.
- A new class in the course form starts at 09:00–10:00, like every other new weekly time.
- The starter Türkçe plan's tips no longer assume which languages you already speak or what you study.
- Every default time of day (a new weekly time, a new event, the Timetable's first hour, midnight and end-of-day rules) lives in one file, `packages/domain/src/time.ts`. The guard's time warning skips that file and midnight, and the remaining warnings are reviewed exceptions, each with its reason.

## [1.5.0] - 2026-10-29

### Added

- **Finances**, a new section for organising what comes in each month and where it goes:
  - **This month**: income, fixed costs, money set aside and everyday budgets add up to what's **not planned yet**, so every lira gets a job. **Safe to spend today** shares what's left of your budgets over the days left, and shows what you've spent today.
  - **Log spending** in two taps: type the amount, tap what it was for. Each category shows what's left in it. It's in the Add menu (`N`) and on Today, and each purchase can be undone, edited or deleted.
  - **Fixed costs** like rent and the phone, with their due day and a one-tap **Paid**. Subscriptions from Accounts count as fixed costs by themselves. Costs due within 3 days or overdue show in Needs attention.
  - **Subscriptions can log themselves**: in Accounts, pick the wallet a monthly or yearly subscription is charged to, and on each renewal day Hop logs the charge there, marked "Logged automatically". Delete one that didn't happen and it stays deleted; cancel the subscription and it stops.
  - **Monthly income** that's expected until you mark it **Received**, plus any other money that comes in.
  - **Wallets** (cash, bank, card, app) in lira, dollars or euros, with their balances, **Move money** between them (with what arrived when the currencies differ), and **Match balance** for when Hop and your banking app disagree.
  - **Wish list**: each wish waits 30 days before it can be bought, with its price, why you want it and a link. Put money aside for it, then buy it or drop it.
  - **Savings** such as an emergency fund, with a goal, a monthly amount and months to go. Money set aside stays in your wallets but counts as spoken for.
  - Totals are in lira. Dollar and euro amounts use the rate you type in for the month; Hop never looks rates up or connects to a bank, and refuses card and account numbers.
  - `G` then `F` jumps to Finances.

### Fixed

- Dates in the middle of a sentence keep their capitals everywhere: “Paid Thu 1 Oct”, not “thu 1 oct”.
- Fields side by side in a dialog stay lined up when one of them has a hint under it.
- Tall dialogs no longer show a second scrollbar along their edge.

## [1.4.0] - 2026-10-27

### Added

- **Your day** on Today: everything timed today in time order (classes, meetings, work hours, timed habits). The block on now is highlighted with when it ends, earlier ones fold away behind "Show earlier", overlapping blocks share a row, and gaps of 30 minutes or more show as free time. Work and habits are ticked right there.
- Timed habits: give a habit times of day, each only between two dates if you like, so one habit can change times when your week changes. Its days follow from the times, and a habit counted in minutes is as long as that day's times (2 h on Sunday, 30 min on a weekday).
- Repeating work: a task can repeat every week at set times (a part-time job, Mon–Fri 09:00–13:00). Each day is ticked done or skipped on its own; a day not ticked is history, never overdue, and doesn't move to the next day. Plan → Tasks has a **Repeating** list, and weekly and monthly reviews show each one's days done, skipped and missed.
- Repeating events: an event can repeat every week with its own time on each day (Tuesday 18:00, Saturday 10:30), and one date can be skipped.
- Events can now be opened from the Calendar to edit or delete. There is a **Meeting** type.
- Calendar → Week → **Timetable**: the week as an hour grid, coloured by class, event, work and habit, with untimed things above. On a phone it shows one day at a time. The choice is remembered on each device.

## [1.3.0] - 2026-10-26

### Added

- Radar: every find can be edited (title, link, type, source, why, topics, language, date), from its "…" menu.
- Radar → **To explore**: a shelf for things you're curious about but aren't sure deserve a try. Put a find there when saving it, or with "Curious: to explore" in the inbox. It never shows as stale; look through it at your January and August reviews.
- A **Website** type for finds. Pasting a bare address like `https://note.com` picks it for you.
- Classes on the Calendar: the weekly classes of every course you're taking show on the days they happen, with their time and room, and there's a **Classes** filter. Classes run between the course's first and last class (or its term's dates) and skip holidays from the İTÜ calendar.
- Courses from anyone, not only İTÜ: set who gives the course (TÖMER, a weekend course…) and use any short code. Only İTÜ courses need a SIS code.
- A course can have its own first and last class date. A course with classes but no dates and no term says so on its page.
- The New event dialog points to courses for a class that repeats every week.
- Habits are counted in minutes, pages or times, with a target and an optional minimum for bad days. Today shows the target next to each habit; tap it to log part of it ("5 of 10 pages") or more than the target. One tap on the circle still logs the whole target.
- A habit logged below its target shows a half-filled circle and a half-filled day square. Reaching the minimum keeps the day.
- Never zero twice: when a habit was missed last time and nothing is logged yet today, Today's "Needs attention" asks for at least its minimum.
- Each of the last seven days under a habit has its weekday letter, with today's in bold.
- A habit counted in pages and linked to a book takes the pages read that day from the book's log.
- Türkçe → Minimum day: each plan activity has a tier (Minimum, Standard or Extended). The minimum is listed first on Today and the Türkçe page, says "Minimum done" once every minimum activity is ticked, and the week shows "Minimum kept: 6 of 7 days". Extended activities sit under "If you have time" and never count against the day or the week.

### Changed

- Today's "Classes today" now appears whenever a class is coming this week, not only during an İTÜ term, and follows the course's dates and holidays.
- A habit's four-week consistency counts the days kept, at the target or the minimum ("18 of 24 days kept"); learning time counts what was logged, not the full target. A brand-new habit says "New" instead of 0%.

### Fixed

- A new course no longer saves a Monday class you didn't add.

## [1.2.0] - 2026-10-23

### Added

- Skill checks on Türkçe → Progress: log a measured result for speaking, writing, listening, reading, vocabulary or grammar (a 2-minute recording, a timed text, a dictation, a test). You enter the counts; Hop shows words per minute, errors per 100 words or % right as you type.
- Each area shows its latest result, its last eight checks as a small trend, and when it was last checked. Every check can be opened from "All checks" to edit or delete, with Undo.

### Fixed

- Renaming a level checkpoint no longer stops "Finished it" from ticking the goal's matching criterion.

## [1.1.0] - 2026-10-23

### Added

- Proven skills: a skill's level now comes from its evidence instead of a self-rating. Each piece of evidence has a kind (Built, Test, Review, Used, Top or Learned), attested kinds name who vouched for them, and proof of a tool skill stops counting after 18 months. An optional notification says when that happens.
- Learned evidence for books, courses and tutorials. It stays in a skill's history but never raises its level. Finishing a book records it as Learned, and earlier "Read …" entries become Learned.
- A completed İTÜ course offers to add its grade as proof.
- Evidence can be edited from the skill drawer and the Evidence tab.
- On a block day, a habit linked to a goal shows that goal's next task on Today, with Start, Done and Skip.

### Changed

- The old self-rated level is still shown where one was set, but new skills don't get one.

## [1.0.0] - 2026-10-22

### Added

- The first numbered release. It covers everything built so far: Today, Plan, Calendar, Türkçe, İTÜ, Goals, Career, Growth (with Reading and Radar), Notes (with Accounts), Review and Settings, plus quick add, search, undo, notifications, daily backups with tested restores, password sign-in, and an installable app that opens offline.
- Settings shows which version of Hop this device runs. When the server has a different version, it offers a reload.
- `/api/health` reports the server's version.

### Changed

- `deploy/update.sh` installs the newest release (the highest `vX.Y.Z` tag) instead of the newest commit on `master`. It refuses to take Hop back to an older release, and after the restart it checks that the new version is the one answering.

[Unreleased]: https://github.com/nhussein2026/hop/compare/v1.8.0...HEAD
[1.8.0]: https://github.com/nhussein2026/hop/releases/tag/v1.8.0
[1.7.0]: https://github.com/nhussein2026/hop/releases/tag/v1.7.0
[1.6.0]: https://github.com/nhussein2026/hop/releases/tag/v1.6.0
[1.5.5]: https://github.com/nhussein2026/hop/releases/tag/v1.5.5
[1.5.4]: https://github.com/nhussein2026/hop/releases/tag/v1.5.4
[1.5.3]: https://github.com/nhussein2026/hop/releases/tag/v1.5.3
[1.5.2]: https://github.com/nhussein2026/hop/releases/tag/v1.5.2
[1.5.1]: https://github.com/nhussein2026/hop/releases/tag/v1.5.1

# Proposal: Did It Happen (Classes and Events), and a Reading Habit with Its Book

Written 2026-12-09 in a planning chat. Sources: a list of requests kept in Hop's own Notes. Every finding below was checked against the code (v1.7.0). This is the hand-off to implementation chats: read the part you're building whole before changing code.

**Agreed 2026-12-09:** both parts, in v1.9.0, with the recommended answers to the three open points (a linked habit's tick opens Log pages; unmarked classes are asked about in the weekly review, never assumed; Ventures and Job sources move to v1.10.0).

| # | Change | Version | Size |
| --- | --- | --- | --- |
| A | [Did it happen: classes and events](#a-did-it-happen-classes-and-events) | **v1.9.0**, after [V4](2026-12-view-first.md#v4-an-event-opens-to-read) (v1.8.0) | Medium (migration) |
| B | [A reading habit and its book](#b-a-reading-habit-and-its-book) | **v1.9.0** | Small |

## A. Did It Happen: Classes and Events

Hop records whether most scheduled things happened: a habit is done, done at its minimum or missed; repeating work is done, skipped or missed. Classes and events record nothing. So a review can't say which classes were attended, and a meeting leaves no trace of what came out of it.

The only attendance in Hop is an absence counter on a course's Final eligibility (VF) panel, and it shows only when a course has a VF rule with a maximum number of absences. Courses from other providers, such as a language school or an online programme, have nothing.

**Method** (see the [methods proposal](2026-12-methods.md)): monitoring progress, recorded rather than remembered. For events, writing the key points from memory soon after is a form of retrieval practice, and turning each action into a task makes it a plan with a time.

### A1. Classes: attended or missed

- Each class of a course you're taking can be marked **Attended**, **Missed**, or **No class** (cancelled, or the teacher didn't come). Classes on holidays already don't appear, so they're never asked about.
- **On Your day and a Calendar day**, a class gets a tick for Attended, and **Missed** beside it, the way repeating work has Done and Skip. Undo like every tick. A class can be marked from the moment it starts.
- **On the course page**, an **Attendance** section lists the classes so far, newest first, with their marks, and a count: "Attended 14 of 15 · 1 missed". Unmarked past classes are listed as Not marked, and each can be marked there.
- **Final eligibility (VF):** absences are counted from classes marked Missed, plus the number already entered with the counter, which stays for absences from before marking started and for corrections.
- **Weekly review:** a Classes line for each course that met that week: "Weekend course: 2 of 2 attended". Past classes left unmarked are listed with **Mark all attended**, and each can be marked one by one. An unmarked class is never counted as attended.
- **Data:** `class_attendance`: course, date, start time (a course can meet twice on one day), status (`attended`, `missed`, `no_class`), optional note, timestamps. The migration only adds. Backups include it and still restore older backups.

Acceptance:

1. A class on Your day can be ticked Attended or marked Missed, with Undo; the course page shows the mark and the count.
2. A course with a VF absence limit of 3, a counter at 1 and two classes marked Missed shows "Absences 3 of 3. None left."
3. The weekly review lists a past class left unmarked; Mark all attended marks every unmarked class of that week, and the line shows them as attended.
4. A course from a provider without VF shows Attendance on its page too.
5. A backup made before this version still restores.

### A2. Events: attended or not, and what came out of it

- An occurrence of an event can be marked **Attended** or **Didn't go**, with an optional reason: **Cancelled**, **Clashed with something else**, or **Chose not to go**. For a repeating event, each date is marked on its own. Skip this one, for a date cancelled in advance, stays as it is; a skipped date isn't asked about.
- **What came out of it**, for an attended occurrence:
  - **Key points**: up to three lines, the things worth knowing.
  - **Actions**: things to do. Each becomes a task with one tap, linked to the event's goal, project or opportunity, with "From Study group, 10 Dec" in its description.
  - **Write a note**: for longer notes, opens a new note titled "Study group · 10 Dec".
- **Where:** the event panel ([V4](2026-12-view-first.md#v4-an-event-opens-to-read)) of a past occurrence has a **How did it go?** section. On Your day, an event that has ended shows Attended and Didn't go on its row.
- **Routine isn't asked about.** A repeating Personal event is routine ([C](2026-11-notes-calendar-finances.md#c-a-calendar-you-can-browse)), so its row has no prompt; it can still be marked from its panel. An event linked to an application keeps its own timeline in Career, so it isn't asked about here either.
- **Calendar and search:** a day's panel shows an event's mark and its key points. Search finds key points.
- **Weekly review:** "Events: 3 attended, 1 didn't go, 1 not marked", with the key points of the week's events listed under it.
- **Data:** `event_occurrences`: event, date, status (`attended`, `missed`), reason (nullable: `cancelled`, `clash`, `chose_not`), key points (up to three lines), timestamps. Tasks made from actions are ordinary tasks. The migration only adds. Backups include it and still restore older backups.

Acceptance:

1. A repeating Team sync, opened from last Tuesday, can be marked Attended with two key points and one action; the action is a task linked to the event's project, and next Tuesday is unmarked.
2. A Study group marked Didn't go with "Cancelled" shows that in the Calendar day panel and counts as not attended in the review.
3. A repeating Personal event shows no prompt on Your day.
4. Search for a word in a key point finds the event and its date.

Not building: attendance for habits or tasks (they have their own states), people at a meeting, minutes or agendas, reminders to mark, statistics of attendance across courses.

## B. A Reading Habit and Its Book

A book on the Reading shelf can be linked to a habit (the book's form → Habit). Logging pages on the book then ticks the habit, with the pages read as the day's amount. The link only works one way: ticking the habit, or logging its amount, leaves the book where it was. So with a habit like Morning reading, either the book's progress falls behind, or pages get logged twice.

- **The habit knows its book.** A habit that a book on the shelf is linked to shows it on its row and in its panel ([V3](2026-12-view-first.md#v3-a-habit-opens-to-read)): "Book: The title · page 200 of 435".
- **Ticking it opens Log pages** for that book, filled in with the last page logged plus the habit's target, so one tap and Save log both. The habit's **Log how much** does the same. If more than one book being read is linked to the habit, Log pages starts with a choice of book.
- Undo right after logging takes back both the pages and the tick, as logging on the book does today.
- **Finishing the book:** the Finished dialog offers to link the next book waiting under Want to read in the same language: "Link Next title to Morning reading?" with **Link and start reading**. With none waiting, it says "No book in this language is waiting" and links to the Reading shelf.
- A habit without a linked book works exactly as it does now.
- **Data:** none. The link is the book's existing `habitId`.

Acceptance:

1. Morning reading, linked to a book at page 200 with a target of 10 pages, opens Log pages at 210 when ticked; Save moves the book to 210 and ticks the habit with 10 pages.
2. Finishing that book offers the next waiting book in the same language; accepting starts it and links it to the habit.
3. A habit with no linked book ticks in one tap, as before.

Not building: linking a habit to a course book, a reading goal by pages per week, reading statistics beyond the book's own.

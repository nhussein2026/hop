# Proposal: A Method for Each Goal, and Results Next to Effort

Written 2026-12-05 in a planning chat. Every finding below was checked against the code (v1.7.0). This is a plan to review, not a hand-off yet: nothing here is under Next in the roadmap.

**Agreed 2026-12-05:** the three headlines and their order. **Waiting for review:** the details below, and the [open questions](#open-questions).

| # | Part | When | Size |
| --- | --- | --- | --- |
| 1 | [The Methods page](#1-the-methods-page): the few methods Hop relies on, the evidence for each, and where each lives in Hop | Right after review. Docs only. | Small, no code |
| 2 | [Results next to effort](#2-results-next-to-effort): a result measure on a goal, shown beside the effort Hop already records, in the goal page and the weekly review | **v1.10.0** proposed, after v1.9.0 | Medium (migration) |
| 3 | [A method for each kind of goal](#3-a-method-for-each-kind-of-goal): Learn, Skill, Habit, Outcome or Project, each with its own suggested setup | Backlog. Decided after 8 weeks of Part 2 values. | Medium to large, in three pieces |

## Problem

Hop organises well. It records what was done in detail: habits ticked, minutes practised, tasks finished, applications sent. It records much less about whether that work is producing results.

- A goal's progress is the share of its yes/no criteria that are met. That says where a goal stands, but it moves rarely and in steps, and it can't tell a month of work that's moving the goal from a month that isn't.
- Only the language track measures results (skill checks and practice tests) and states a method (spaced reviews, close reading and listening plus volume, every skill every week, lighter days that still count). Other goals have neither.
- Each feature is reasonable on its own, but nothing names the method behind it or says how Hop would know it works. Seen from outside, they can look like separate pieces rather than one approach.

## Principles

- **A few well-supported methods, not many.** Research on learning and habits is uneven: some findings are solid, many popular ones are weak or myths. Hop uses the solid ones and says how strong each is.
- **Your own results are the final evidence.** A method that works in studies but not for you gets changed. Hop shows effort and results side by side so you can tell.
- **Hop suggests; it never enforces.** No new required field. A goal without a measure or a kind works exactly as it does today.
- **Results, not activity.** One result per goal, not a dashboard of numbers.
- **Low cost.** Adding a value takes under a minute. Part 2 adds about two minutes to the weekly review.

## What Hop Already Does

| Method | Where it is in Hop |
| --- | --- |
| Habits take months to form, and one missed day doesn't undo them | A 4-week consistency rate instead of streaks; a minimum for bad days; "never zero twice"; Skip only on days a habit can't happen (H, v1.8.0) |
| Deciding when and where in advance | Timed habits, repeating work with set times, Your day, the Timetable |
| Spaced practice and testing yourself | The language track's Anki reviews before new cards |
| Practice with feedback | Language skill checks judged by a teacher, a tutor or an exam; skills proven with evidence, where a test counts for more than a certificate |
| Specific goals | A goal's why and its criteria ("how you will know it's reached"), milestones |
| Monitoring progress | Habit consistency, the Career Funnel and rates by source, language checks and practice tests |
| Reviewing and adjusting | The evening reflection; the weekly review with one change for next week; the monthly review |

## 1. The Methods Page

A new page, `docs/METHODS.md`, linked from the product specification's philosophy section and the README.

- For each method: what it is in one sentence, how strong the evidence is (**Strong**, **Moderate**, or **Practice**, meaning common practice without strong research), the main source, where it lives in Hop, and how Hop can tell whether it works for you.
- A short list of popular ideas Hop deliberately doesn't build on, with the reason.
- **One new rule for proposals:** each proposal names the method it relies on and the result that will show whether it works. [Development](../DEVELOPMENT.md#from-request-to-release) step 1 says so.
- A method's entry changes when a large replication changes the picture, or when your own results contradict it for long enough to matter.

### Draft Contents

| Method | What it is | Evidence | Where in Hop | How Hop can tell |
| --- | --- | --- | --- | --- |
| Spaced retrieval | Test yourself instead of re-reading, with growing gaps between sessions | **Strong.** Dunlosky et al. 2013 rated practice testing and spaced practice the two most useful study techniques; Cepeda et al. 2006 | Language track (Anki). Part 3: spaced note reviews for Learn goals | Check and test scores; how often reviewed notes are recalled |
| If-then plans | Decide when and where you'll act: "after class, on the bus, Anki" | **Strong.** Gollwitzer & Sheeran 2006, a meta-analysis of 94 studies, found a medium-to-large effect | Timed habits, repeating work, Your day | Hop can compare the 4-week rate of timed and untimed habits |
| Specific goals with feedback | A clear, challenging target, and regular news of where you stand | **Strong.** Locke & Latham 2002 | Goal criteria. Part 2 adds a result measure with a target | The measure against its target line |
| Monitoring progress | Recording where you stand makes reaching a goal more likely | **Strong.** Harkin et al. 2016, a meta-analysis; the effect is larger when progress is written down | Habit rates, the Funnel, checks. Part 2 does it for every goal with a measure | Part 2 itself |
| Habits form over months | A new habit takes about 66 days on average, anywhere from 18 to 254; one missed day doesn't undo it | **Strong.** Lally et al. 2010 | 4-week rate, minimum, never zero twice, no streaks | The 4-week rate climbing and staying |
| Practice with feedback | Practise the weak parts, with someone or something telling you what was wrong | **Moderate.** Ericsson et al. 1993; Macnamara et al. 2014 found practice explains a real but modest share of skill, smallest in education and professions | Language checks; skill evidence. Part 3: Skill goals | Checked levels over time |
| Debriefs | A short, honest look back with one change, done regularly | **Strong.** Tannenbaum & Cerasoli 2013, a meta-analysis, found debriefs improve performance by about 20–25% | The weekly review's one change | Part 2 shows whether the result moved after the change |
| Obstacle and plan | Picture the goal, then the most likely obstacle, then an if-then plan for it | **Moderate.** Oettingen's mental contrasting research; smaller and less replicated than if-then plans alone | Part 3: an optional obstacle and plan on a goal | Whether the planned obstacle shows up in reviews |
| Planning for delays | People underestimate how long their own work takes, even knowing past work ran late | **Strong.** Buehler, Griffin & Ross 1994 | Part 3: how late your past milestones landed, shown when you add a new one | Milestones on time, before and after |
| Actions you control, results you don't | For results other people decide, such as a job, track your actions and their results separately | **Practice.** Common in management; little direct research | The Funnel. Part 3: Outcome goals | Results per 10 actions |

Not built on, and why:

| Idea | Why not |
| --- | --- |
| "21 days to form a habit" | Not supported. Lally et al. 2010 found about 66 days on average and wide variation |
| Learning styles (visual, auditory …) | Matching teaching to a preferred style hasn't been shown to help (Pashler et al. 2008) |
| Willpower as a tank that runs out | Large replications of "ego depletion" found little or no effect (Hagger et al. 2016) |
| "10,000 hours" | A misreading. Practice matters, but explains only part of skill (Macnamara et al. 2014) |
| Streaks and badges | Hop's own principle: progress over streaks. A broken streak can end a habit that one missed day wouldn't |
| Productivity scores | One number for a person hides what's working and what isn't |
| Pomodoro timers | Fine if they suit you, but little direct evidence; nothing in Hop needs one |

## 2. Results Next to Effort

### A result measure on a goal

- A goal can have **one result measure**, or two at most. It's optional.
- A measure has a name, a unit, a direction (higher is better, or lower), and **targets on dates**. Between two targets the expected value is a straight line, so Hop can say at any date whether you're on track. A single target with no date is also fine.
- **Where its values come from:**
  - **Entered by hand**, the default: Add a value on the goal page, or in the weekly review.
  - **From Hop**, with nothing to type, from data Hop already has:
    - A language track's practice test total.
    - A language track's latest skill check in one area: percent right, words per minute, or errors per 100 words.
    - Career: applications, responses and interviews, per week or per 4 weeks (the Funnel's own counts).
    - Milestones reached for this goal.
- **Status:** **On track** (at or past the target line), **Behind** (short of it), or **No recent value** (nothing for 3 weeks, with Add a value).

### Effort, from what Hop already records

For each goal, effort is what's already linked to it: the 4-week rate of its habits, tasks done, and minutes practised when it has a language track or minutes-counted habits. Nothing new is entered.

### On the goal page

- A **Result** card: the latest value, the target line, and a small chart of values over time with the target line through it.
- Under the chart, on the same weeks: effort per week. Effort and result can be read together at a glance: effort up and result flat, or both rising.
- A goal without a measure shows "Add a result measure" once; **This goal doesn't need one** hides it for good.

### In the weekly review

- A new **Effort and results** section: one line per active goal with a measure, for example "Language: 19 h, 6 of 7 minimum days · practice test 58, target 62 · Behind". The line is saved with the review, so an old review shows what it showed then.
- **When to change the method:** when a goal is Behind in two reviews in a row while its effort held at its usual level, the review asks: "Effort is there, but the result isn't moving. Why?" with **The method**, **The target is too high**, **Too soon to tell**, and **Something else**. The answer is saved, and the review's one change is pre-filled with the goal's name.
- When effort fell instead, it asks about time, not method.
- In the **monthly review**, one question per measure: "Does this number still show the goal moving?" A number that becomes the aim stops showing the goal, so it's checked once a month.

### Language track

- The Backlog's [score targets for mock exams](2026-10-turkish-c1-measurement.md#d-score-targets) become one case of this part: a language goal's measure is "Practice test total", with targets on dates. They're built here, not separately.
- [Gates](2026-10-turkish-c1-measurement.md#gates) stay a separate Backlog item: they judge several targets at one checkpoint, which a single measure doesn't.

### Data

- `goal_measures`: goal, name, unit, direction, source (`manual`, `practice_test`, `language_check`, `career`, `milestones`), source settings, targets (`[{ date, value }]`), position, timestamps.
- `measure_values`: measure, date, value, note. Only manual measures store values; the others are read from their source.
- The weekly review's saved facts get an optional `goals` list. The monthly review's answers are stored with it.
- Migrations only add. Backups include both tables and still restore older backups.

### Acceptance

1. A language goal with the measure "Practice test total" and targets 55 on 1 March and 75 on 1 June shows a target of about 62 on 1 April. A test of 58 that day shows Behind.
2. A goal with a manual measure takes a value from its page and from the weekly review; the chart shows it beside that week's effort.
3. The weekly review lists each goal with a measure, its effort, value, target and status. Reopening an earlier review shows the lines as they were.
4. Two Behind reviews in a row with steady effort show the method question; the answer is saved and pre-fills the one change.
5. A goal without a measure looks and works as before, and nothing asks for one after This goal doesn't need one.
6. A backup made before this version still restores.

Not building: measures on habits or tasks (they belong to goals), more than two measures per goal, a score for the person, Hop changing a method by itself, AI judging the results.

## 3. A Method for Each Kind of Goal

Goals all look alike in Hop: a name, a why, criteria, and the habits and tasks linked to them. But learning a subject, building a skill, keeping a habit, getting a job and shipping a project need different work and show progress differently. Part 3 lets each goal follow the method that fits its kind. It's planned now, and its pieces get scheduled once 8 weeks of Part 2 values show which goals stall and why.

### 3a. Kinds and method cards

- A goal gets an optional **kind**, separate from its area (the area is the part of life, the kind is how the goal is pursued). Without one, nothing changes.
- The goal page shows the kind's **method card**: two or three lines from the Methods page, the setup Hop suggests, and that setup as a checklist with what's already in place ticked. Dismissible. Never required.

| Kind | Method | Suggested setup | Suggested result measure |
| --- | --- | --- | --- |
| **Learn**: a subject, a course, a language | Spaced retrieval; mix topics in a session | A timed self-test habit; spaced reviews of its notes (3b); a check every 2 to 4 weeks | A self-test or exam score |
| **Skill**: something you do, such as writing, speaking or coding | Practice with feedback on the weak parts | A practice habit with a minimum; a check judged by someone else each month; evidence on the skill | A checked level, or a timed test |
| **Habit**: a behaviour, such as exercise or reading | If-then plans, a minimum, the 4-week rate | A timed habit with a minimum; Can be skipped only if some days it can't happen | The habit's 4-week rate, which is built in |
| **Outcome**: a result others decide, such as a job, a place or a sale | Separate the actions you control from the results you don't | A weekly target for actions (applications sent, people contacted); the Funnel | Responses or interviews per 10 actions |
| **Project**: something to ship, such as a website | Dated milestones, always one next step, room for delays | Milestones; one open next task; the delay hint (3c) | Milestones reached on time |

- **Obstacle and plan, for any kind:** two optional lines on a goal: "What's most likely to get in the way?" and "If that happens, I will …". They show on the goal page, and in the weekly review when the goal is Behind.
- **Outcome goals:** the weekly action target shows on the goal and in the weekly review: "Applications this week: 2 of 3".

### 3b. Spaced reviews of notes, for Learn goals

- A note can be **added to reviews**. Hop schedules it at growing gaps: after 1, 3, 7, 14, 30 and 60 days.
- A review asks you to **recall first**: it shows the note's title and topics, you try to remember what it says, then open the text and rate the review: **Forgot**, **Hard** or **Easy**. Forgot starts the gaps again; Easy skips one.
- Today shows one line when reviews are due: "4 notes to review · Machine learning". Reviews are grouped by the goal or course the notes belong to.
- It's for ideas and topics, not flashcards. Single words and facts stay in Anki.
- **Data:** `note_reviews`: note, due date, step, last result, history. The migration only adds.

### 3c. Planning for delays, for Project goals

- Today a milestone's date is its target until it's reached, then the day it was reached, so how late it was isn't kept. 3c adds `milestones.planned_date`, kept when a milestone is reached. Delays are measured only from then on.
- With 3 or more reached milestones, the goal page shows "Your milestones land 9 days late on average", and adding a milestone says the same, with **Add 9 days** as an option.

### Acceptance (outline; detailed when scheduled)

- A goal set to Learn shows the Learn card, with ticks for the setup already in place, and hides it when dismissed.
- A note added to reviews comes back after 1, 3 and 7 days; Forgot brings it back the next day.
- After 3 milestones reached late, adding a milestone offers the average delay.

Not building: an AI coach or plan generator, a scheduler that fills your week, required kinds or setups, flashcards inside Hop, timers.

## Order and Size

| Step | Needs | Your time |
| --- | --- | --- |
| 1. Methods page | Your review of the draft above | About 15 minutes to read |
| 2. Results next to effort | Part 1; v1.8.0 and v1.9.0 released | Setting up a measure: 2 minutes per goal. Then about 2 minutes a week in the review |
| 3a, 3b, 3c | 8 weeks of Part 2 values; each piece agreed on its own | Nothing required |

## Risks

| Risk | How the plan handles it |
| --- | --- |
| Tuning the system instead of doing the work | Everything optional; at most two measures per goal; about 2 minutes a week |
| The number becomes the goal | The monthly review asks whether each number still shows the goal moving |
| Reading too much into a few values | The method question needs two Behind reviews with steady effort, and it's a question, not a verdict. Hop never claims a method "works for you" |
| Research changes | Each method states how strong its evidence is, and the page changes when it does |

## Open Questions

1. One measure per goal, or up to two?
2. Part 2 in v1.10.0, after v1.9.0, or earlier?
3. Fold score targets for mock exams into Part 2 (recommended), with Gates staying separate?
4. Start Part 3 after 8 weeks of Part 2 values, or on a fixed date?
5. Keep the Methods page public (recommended: it has nothing personal, and shows how Hop is designed)?

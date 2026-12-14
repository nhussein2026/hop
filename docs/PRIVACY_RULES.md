# Privacy Rules for Building Hop

Hop is a personal app built around its owner's real life, and its code is public. These rules keep the two apart. They apply to people and AI tools alike. The guard (`yarn guard`) enforces what it can; the rest depends on following them.

## The Principle

**Hop's features are general. The owner's life is data.** Code, tests, docs and examples describe what anyone could do with Hop. The owner's real week, money, people and plans exist only in their own Hop database, and in a private folder that is never published.

## Decision Order

Go through these in order for anything you write: code, a test, a comment, a doc, a UI hint, a commit. The first one that applies decides.

1. **Is it a secret?** A password, key, token, or card or account number. → Never in the repository, private or public. Hop doesn't store them either.
2. **Is it real information about the owner's life?** See "Never Published" below. → Never in a published file. Real planning context goes in `docs/private/`. The owner's real data is entered in Hop after a release.
3. **Does it only make sense for one person's routine?** A hard-coded time, day, place, employer, person, amount, habit or rule. → Make the capability general and the specifics data or a setting. Not "the Saturday session is three hours", but "a habit can have a different length on each day".
4. **Would the feature give away private behaviour even when it's general?** Its name, its defaults, or the fact that it exists. → Generalise it further, so the private use becomes one case of a general feature. Timed habits cover any daily practice without naming it. If it can't be generalised, stop and ask the owner. Don't build it as it is.
5. **Is it an example?** → Use the fiction set below.
6. **Is it a public fact or a public format?** A university's course-code format, a public exam's sections and pass mark. → Fine, as an optional preset, never assumed for everyone.
7. **None of these?** → Follow [Development](DEVELOPMENT.md) and the [ADRs](ADR/).

When unsure, treat it as private and ask.

## Never Published

- **Routine:** times and places of the owner's days and weeks.
- **Money:** income, rent, balances, banks and apps used, purchases.
- **Religion or beliefs, health, family.**
- **Work:** employer details, working hours, job decisions, offers.
- **Projects** the owner hasn't announced.
- **Real people:** names, email addresses, invitations, messages.
- **Plans with personal stakes:** scholarships, visas, and deadlines tied to them.
- **Machine details:** local paths, user names, network names, IP addresses, real calendar or account IDs.

## Features

- State the problem without the owner's life: "someone with a fixed weekly timetable…", not "the owner's week".
- No personal names, times, days, places, amounts or people in code, defaults, migrations or seed data. Defaults must suit anyone.
- Names follow the general concept. Identifiers, labels and copy say "work shift", "meeting" or "midday break", never a real job, group or practice.
- Migrations change structure only. They never insert the owner's data.
- The owner's real set-up is entered in the app after a release, from a private set-up list. Never as seed data, fixtures or defaults.

## Tests, Examples and Screenshots

- Use the fiction set only. Never copy from the real database, a backup, an export, or a real invitation or calendar file.
- Build fake secrets at runtime (`'gh' + 'p_' + …`), so scanners don't flag the test, and never use a real token, even an expired one.
- Take screenshots from a scratch database filled with the fiction set, never from the real Hop.

### The Fiction Set

| Kind | Use |
| --- | --- |
| Jobs | Acme (part-time), Globex (second job) |
| Meetings | Study group, Team sync |
| Courses | Weekend course at City Arts. Real university course codes are public and fine. |
| Habits | Morning reading, Language practice, Gym, Evening walk, Poem of the week, Volunteering |
| People | Ayşe Örnek, Örnek Hoca, Alex Kim |
| Places | Room 101 |
| Money | Main bank, Cash, USD account; income 30,000 TL; rent 10,000 TL |
| Email | user@example.com |
| Files | CV.pdf |
| Password manager | "Password manager" |

## Docs and Proposals

- Each proposal has two parts. `docs/proposals/<name>.md` is public: the problem stated in general terms, the design, acceptance criteria and what isn't being built, with fiction examples. A private counterpart holds the real context, the owner's decisions and the set-up list.
- ADRs, the changelog, the roadmap and the README follow the same rules.
- Commit messages and branch names describe the change, not the owner's life: `feat(habits): different lengths per day`.

## The Guard

`yarn guard` checks every file that would be published: for private terms, secrets, email addresses, machine details and card-shaped numbers. It runs before AI tools write a file, on every commit and push, in CI, before every release, and before every publish.

When it refuses:

- **Fix the content.** Use the fiction set, or make the specific thing data.
- **Never** use `--no-verify` to get past it, weaken a rule, add an `allow` entry, or remove a private term **without the owner's explicit yes** in the conversation.
- When a new private name appears (a project, person or employer), it's added to the private denylist in the same change.

## For AI Tools

- Read this file before changing anything. `AGENTS.md` and `CLAUDE.md` point here.
- Don't open the real database, backups or exports unless the owner asks for a debugging task. Never copy anything from them into the repository.
- Planning conversations may use the owner's real context, but write it only to the private folder.
- Before finishing a change, run `yarn guard tree`, `yarn test`, `yarn typecheck` and the web `tsc`. List any new example data you introduced.

## Which Rule Wins

1. The owner's direct instruction in the conversation. If it conflicts with these rules, say so and explain why first. The guard still applies.
2. This file.
3. The [ADRs](ADR/).
4. [Development](DEVELOPMENT.md) and [Security](SECURITY.md).
5. The [Roadmap](ROADMAP.md) and the proposals.

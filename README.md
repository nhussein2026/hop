<!-- readme-standard: 1.1 -->
# Hop

This repository is a snapshot of Hop v1.8.0, published in December 2026. Hop is still in daily use and developed privately; this copy isn't updated.

## Overview

Hop is a private, self-hosted planning app for one person. It turns long-term goals into today's actions, tracks career opportunities, university and language-exam work, and keeps the evidence of progress, across a laptop, phone and tablet. Everything lives in one SQLite database on a server you control: no accounts, no third-party services, no telemetry. There is no hosted demo.

| Area | What it does |
| --- | --- |
| **Today** | One next action, **Your day** (everything timed today as a timeline: classes, meetings, work hours and timed habits, with what's on now and the free gaps), today's priorities, habits, classes, deadlines that need attention, what's coming up, and a short reflection. |
| **Plan** | Agenda, all tasks (work at set times every week is one repeating task), and habits counted in minutes, pages or times, with a target, a minimum for bad days, and optional times of day. Log part of a habit or more than its target; four-week consistency counts the days kept (missing a day never resets a streak), and Today warns before a habit is missed twice in a row. |
| **Calendar** | Month and week views of events (one-off or every week), tasks, repeating work ticked per day, deadlines, and the weekly classes of the courses you're taking, between their first and last class and never on a holiday. The week also shows as a **Timetable**: an hour grid of everything timed. |
| **Türkçe** | The road to a language exam, set up for the İTÜ TÖMER C1 certificate: a daily plan across listening, reading, writing, speaking and words, ticked off in a tap, with a minimum that keeps a bad day from being a zero and extras for days with time to spare; a weekly balance that flags the skill falling behind; level checkpoints up to the exam; practice test results scored like the exam. On phones it takes İTÜ's place in the tab bar. |
| **İTÜ** | This term at a glance, courses (from İTÜ or anyone else, like TÖMER or a weekend course) with grade tracking, target averages and the VF (final eligibility) attendance limit, a file library, thesis and research ideas, and a handbook of key dates and links. |
| **Goals** | Outcomes with success criteria, milestones, progress history, and health signals. |
| **Career** | Opportunity pipeline with follow-ups, interview prep, activity timeline, people and interactions, resumes with files, and analytics. |
| **Growth** | Skills whose level is earned from evidence (Claimed, Practised, Verified, Top-tier), with a warning when a skill you list publicly has no proof and when proof is about to expire; projects, evidence, milestones, **Reading**: books for your field with who suggested them and why, pages read each day, pace, and library loans counted down to their due date, and **Radar**: an inbox for interesting finds (repos, papers, books, models, sites, events) where each find gets one decision, plus a **To explore** shelf for things you're only curious about, which never goes stale. |
| **Notes** | Quick notes, pinned ones first (İTÜ library notes included), and **Accounts**: which login each service uses, what each subscription costs a month, and warnings before renewals and trial ends. Never passwords or card numbers: those belong in a password manager, and Hop refuses card numbers. |
| **Finances** | The month in one view: income, fixed costs (subscriptions from Accounts included), money set aside, budgets for everyday spending, what's not planned yet, and **what's safe to spend today**. Log each purchase in two taps (amount, then category). Subscriptions can log their own charges on their renewal day. Wallets in lira, dollars or euros with their real balances, transfers, and a Match balance for when they drift; a **wish list** where each wish waits 30 days before you can buy it; and savings such as an emergency fund. Rates are typed in by you; Hop never connects to a bank. |
| **Review** | Weekly and monthly reviews built from the period's facts, reflections, and past reviews. |
| **Settings** | Profile, timezone, theme, notification categories, career rules, university terms, backup and export (with the last off-site copy), password, and signed-in devices. |

Across the app: quick add (`N`), search (`/` or `Ctrl/⌘ K`), go-to shortcuts (`G` then `T` Today, `P` Plan, `L` Calendar, `K` Türkçe, `U` İTÜ, `G` Goals, `C` Career, `W` Growth, `N` Notes, `F` Finances, `R` Review, `S` Settings), undo for most changes, in-app notifications, light and dark themes, and an installable PWA that opens offline.

## Project Journey

I started Hop in September 2026 as the one place where my goals, career search, university work and language study turn into each day's actions, on a machine I control. It's the planning app I use every day, built to the specs, architecture decisions and release rules I wrote. In November 2026 I made the code public as a mirror of my private repository, published at each release until v1.8.0, when I froze it as a snapshot ([ADR 0004](docs/ADR/0004-public-snapshot.md)), while the notes and data from my own life stay private.

- **Role:** Sole developer
- **Team:** Solo
- **Dates:** Sep 2026 – present (public snapshot: v1.8.0, Dec 2026)
- **AI use:** Built with Claude Code from the specs, proposals and ADRs I wrote, under written rules for AI tools; I reviewed and tested every change.

## Project Status

**Snapshot of v1.8.0.** Hop is still in daily use and developed privately; the [roadmap](docs/ROADMAP.md) here stops at v1.8.0. It's a personal tool, so I'm not taking contributions.

## Technologies

| Category | Used |
| --- | --- |
| Languages | TypeScript (5.9 in the API and packages, 6.0 in the web app) |
| Frameworks and Libraries | React 19, Vite 8, Zod 4, Drizzle ORM 1.0.0-rc.4; the API uses Node's built-in `node:http` with no web framework |
| Databases | SQLite through Node's built-in `node:sqlite`, with Drizzle migrations |
| Infrastructure and DevOps | Node.js 22 (22.22.1 in `.nvmrc`), systemd, Tailscale for HTTPS, restic for off-site backups, GitHub Actions CI |
| Development Tools | Yarn 4.9.4 workspaces, tsx, Node's test runner, ESLint, Claude Code |

## How to Run

Prerequisites: **Node.js 22.13 or newer** (for `node:sqlite`) and **Yarn 4** (pinned through `packageManager`; run `corepack enable` once if `yarn` is missing).

```bash
git clone https://github.com/nhussein2026/hop.git
cd hop
yarn install
cp .env.example .env
yarn dev
```

Open [http://localhost:5173](http://localhost:5173) and create your password (at least 12 characters). The API runs on port `4321`, and Vite proxies `/api` to it. `./start.sh` does the same, creating `.env` if it's missing.

### Daily use

Build once and run a single process. The API serves the built web app and `/api` from one origin:

```bash
yarn build
yarn start          # http://localhost:4321
```

Run `yarn build` again after pulling changes. Database migrations apply automatically on startup. Running Hop on an always-on server is covered in [Deployment](docs/DEPLOYMENT.md).

### Phone and tablet

Browsers only install a PWA over HTTPS, so Hop needs an HTTPS address that your devices can reach. The simplest private option is [Tailscale](https://tailscale.com):

1. On the machine running Hop, open Hop locally once and set your password.
2. Run `tailscale serve` pointing at `http://127.0.0.1:4321`. Hop can keep `HOST=127.0.0.1`, because Tailscale connects to it locally.
3. Set `COOKIE_SECURE=true` and restart Hop.
4. On each device, open the `https://…ts.net` address and choose **Install app** (Android/Chrome) or **Share → Add to Home Screen** (iOS/Safari).

### Offline

The app opens without a connection, or while your Hop server is switched off, and shows the data you loaded most recently with a banner saying why. Changes made then are **not** queued: they fail with a visible message, and the server stays the only source of truth. When the server answers again, Hop reloads your data by itself; it also reloads when you come back to the app, so changes made on other devices show up. Signing out deletes the offline copy from that device.

### Configuration

Environment variables (see [`.env.example`](.env.example)):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4321` | API port. The Vite dev proxy reads the same value. |
| `HOST` | `127.0.0.1` | Listen address. Hop refuses a non-local address until a password exists. |
| `DATABASE_URL` | `./storage/hop.db` | SQLite file. Created on first start. |
| `BACKUP_DIR` | `./storage/backups` | Where automatic and manual backups are written. |
| `COOKIE_SECURE` | `false` | Set to `true` whenever Hop is served over HTTPS. |
| `OFFSITE_STATUS_FILE` | unset | The off-site backup's status file. Unset, Hop shows nothing about an off-site copy ([Deployment](docs/DEPLOYMENT.md#when-the-off-site-backup-fails)). |
| `WEB_DIST_DIR` | `./apps/web/dist` | Built web app served by `yarn start`. |

The API currently reads `.env` from `apps/api`, its working directory, not from the repository root (see [Limitations](#limitations)). The defaults work without one.

### Backups

- Hop writes a JSON backup on startup and checks hourly, keeping the last **7 days** plus the newest backup from each of the last **4 weeks**. Uploaded files (resumes, library files) are included, so each backup is complete on its own.
- **Settings → Backup and export** shows the latest backup and has **Back up now**, **Test a restore** (restores the latest backup into a scratch database to prove it works), **Download export**, and restore.
- A restore shows exactly what will change, waits for confirmation, saves a safety backup first, and replaces everything in one transaction. Your password and sessions are unaffected.
- Backups sit on the same disk as the database. Copy `BACKUP_DIR` somewhere else regularly; [Deployment](docs/DEPLOYMENT.md) has an off-site backup with restic.

### Development

```bash
yarn dev            # API (tsx watch) and web (Vite) together
yarn test           # All tests; API tests use an in-memory database
yarn typecheck      # Typecheck the API and packages
yarn workspace web lint
yarn setup-hooks    # Once: the guard runs on every commit and push
yarn guard tree     # Check every file that would be published
```

Conventions, schema changes, versions, releases and troubleshooting are in [Development](docs/DEVELOPMENT.md).

## Project Structure

```text
.
├── apps/
│   ├── api/            Node HTTP API: routes, services, repositories, Drizzle schema, auth, backups
│   └── web/            React PWA: screens, editors, store, pure logic in lib/, service worker
├── packages/
│   ├── domain/         Shared domain types and default times
│   └── validation/     Zod request schemas shared by the API
├── db/migrations/      SQL migrations, applied on startup
├── deploy/             systemd units, update script, off-site backup
├── scripts/            release, guard and mirror scripts, with their tests
├── docs/               Spec, architecture, API, database, ADRs, proposals, roadmap
├── .githooks/          Pre-commit and pre-push hooks that run the guard
├── AGENTS.md           Rules AI coding tools read first
└── CHANGELOG.md        What changed in each release
```

The full map is in [Repository structure](docs/hop-structure.md).

## Learning

### Key Concepts

- **Spec-first development:** every feature starts as a design in [docs/proposals/](docs/proposals/) (problem, design, acceptance criteria, what isn't built), then an agreed item with a type, scope and version in the [roadmap](docs/ROADMAP.md). Only items under Next get built.
- **Recorded decisions:** choices that shape the whole app are [ADRs](docs/ADR/) with the alternatives considered: the foundation architecture, versioning and releases, and the private source with a public mirror.
- **Versioned releases:** one branch per item with Conventional Commits and a changelog line; `master` holds only finished work. `yarn release` (`scripts/release.mjs`) builds, tests, lints and runs the guard, sets one version across every workspace, dates the [changelog](CHANGELOG.md) and tags. The server installs only release tags (`deploy/update.sh`).
- **Directing AI tools:** [AGENTS.md](AGENTS.md) and [CLAUDE.md](CLAUDE.md) limit what AI tools build to the roadmap's Next, require the checks before finishing, and forbid pushing, releasing or skipping hooks without my yes. Planning conversations write proposals; implementation happens in a separate one.
- **Privacy by design:** [Privacy rules](docs/PRIVACY_RULES.md) set a decision order for every line of code, test and doc. Features stay general, the owner's life stays data, and tests and examples use a fixed set of made-up people, jobs, places and money.
- **A guard at every layer:** `yarn guard` (`scripts/guard.mjs`) refuses private terms, secrets, email addresses, machine details and card-shaped numbers before an AI tool writes a file, on every commit and push, in CI, before every release and before every publish. `yarn guard self-test` proves it refuses each rule's canary. Its list of private terms exists only in the private repository, so CI here runs the tests and typecheck but not the guard.
- **A generated public mirror:** `yarn mirror publish` (`scripts/mirror.mjs`) built this repository from a release tag and an include list, guarded it, and committed after a review, publishing each release up to v1.8.0. Pushing was always manual. The snapshot was built the same way, with `yarn mirror build`.
- **Layered API:** domain types, Zod schemas, repositories with queries only, services with the rules, routes in `apps/api/src/server.ts` ([Architecture](docs/ARCHITECTURE.md)).
- **Offline-first reading:** a hand-written service worker (`apps/web/public/sw.js`) and a cached copy of the last data, with the server as the only source of truth.
- **Session security:** scrypt password hashing, hashed session tokens in `HttpOnly`, `SameSite=Strict` cookies, sign-in rate limiting and same-origin checks ([Security](docs/SECURITY.md)).

## Limitations

**Known bugs**
- The root `.env` is ignored by `yarn dev` and `yarn start`: `dotenv` reads `.env` from `apps/api`, the API's working directory.
- Smaller interface bugs are listed in the [roadmap's Backlog](docs/ROADMAP.md#backlog).

**Technical limitations**
- One user and one password by design; there are no accounts.
- Offline, the app is read-only: changes made without a connection fail instead of being queued.
- Backups are written to the same disk as the database unless you set up the off-site backup.
- Currency rates are typed in by hand, and Hop never connects to a bank.

**Future improvements**
- The next versions are in the [roadmap](docs/ROADMAP.md): exam gates and an error log for language study, a calendar you can browse, and more finance views.

## Additional Documentation

- [Changelog](CHANGELOG.md): what changed in each release.
- [Roadmap](docs/ROADMAP.md): what gets built next, and in which version.
- [Product specification](docs/HOP_PRODUCT_SPEC.md): vision, principles, domain model and UX rules; the product source of truth.
- [Architecture](docs/ARCHITECTURE.md): layers, data flow, PWA, backups, time handling.
- [Repository structure](docs/hop-structure.md): directory map.
- [Database](docs/DATABASE.md): tables, migrations and the backup format.
- [API](docs/API.md): every HTTP route.
- [Security](docs/SECURITY.md): authentication, sessions and the threat model.
- [Deployment](docs/DEPLOYMENT.md): running Hop on a server and reaching it from your devices.
- [Development](docs/DEVELOPMENT.md): workspaces, commands, conventions, releases and troubleshooting.
- [Privacy rules](docs/PRIVACY_RULES.md): what may be published, the made-up data for tests and examples, and the guard.
- [ADR 0001](docs/ADR/0001-foundation-architecture.md), [ADR 0002](docs/ADR/0002-versioning-and-releases.md), [ADR 0003](docs/ADR/0003-private-source-public-mirror.md), [ADR 0004](docs/ADR/0004-public-snapshot.md): the foundation architecture; versions and releases; the private source and public mirror; the frozen public snapshot.
- [Design proposals](docs/proposals/): the design behind each feature, written before it was built.

## Security

Authentication, sessions and the threat model are in [Security](docs/SECURITY.md). If you forget the password, stop Hop, run `yarn workspace @hop/api auth:reset`, then open Hop on the server to set a new one; your data is kept.

## License

[MIT](LICENSE) © 2026 Nasser Hussein

# Developing Hop

## Setup

```bash
corepack enable          # once, if yarn is missing
yarn install
cp .env.example .env
yarn setup-hooks         # once: the guard runs on every commit and push
yarn dev                 # API on :4321 (tsx watch), web on :5173 (Vite)
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` to the API on the `PORT` from the root `.env`, keeping the browser's `Host` header so the API's same-origin check passes. The service worker is disabled in development; run `yarn build && yarn start` to test PWA and offline behavior.

## Workspaces

| Workspace | Name for `yarn workspace` |
| --- | --- |
| `apps/api` | `@hop/api` |
| `apps/web` | `web` (not `@hop/web`) |
| `packages/domain` | `@hop/domain` |
| `packages/validation` | `@hop/validation` |

## Commands

| Command | What it does |
| --- | --- |
| `yarn dev` | API and web in watch mode |
| `yarn build` | Typecheck everything and build the web app into `apps/web/dist` |
| `yarn start` | Serve the API and built web app on one port |
| `yarn test` | Run every workspace's tests |
| `yarn typecheck` | Typecheck every workspace |
| `yarn workspace web lint` | ESLint for the web app |
| `yarn workspace @hop/api db:generate --name <name>` | Generate a migration from schema changes |
| `yarn workspace @hop/api db:studio` | Browse the database |
| `yarn workspace @hop/api auth:reset` | Remove the password and sessions |
| `yarn release <major\|minor\|patch>` | Release a new version from `master` (see [Versions and Releases](#versions-and-releases)) |
| `yarn guard tree` | Check every file that would be published (see [Privacy and the Public Mirror](#privacy-and-the-public-mirror)) |
| `yarn guard self-test` | Prove the guard refuses every private term and secret shape |
| `yarn setup-hooks` | Install the git hooks that run the guard on every commit and push |
| `yarn mirror build <ref> --out <dir>` | Write the public tree of a commit into an empty folder and guard it |
| `yarn mirror publish [tag]` | Build the public mirror for a release and commit it locally; it never pushes |

## Where Code Goes

A new feature usually touches every layer, in this order:

1. **Domain type** in `packages/domain/src/<area>.ts`, exported from `index.ts`.
2. **Request schemas** in `packages/validation/src/<area>.ts` (`create…Schema`, `update…Schema`, both `.strict()`).
3. **Table** in `apps/api/src/db/schema/<area>.ts`, then a migration (see [DATABASE.md](DATABASE.md#changing-the-schema)).
4. **Repository** in `apps/api/src/repositories/`: queries only.
5. **Service** in `apps/api/src/services/`: rules and validation of state, throwing `InvalidInputError` or `ConflictError` from `errors.ts`.
6. **Routes** in `apps/api/src/server.ts`. Simple collections can use `crudRoutes`.
7. **Backups**: add the table to the snapshot schema and the backup repository.
8. **Web**: an endpoint in `store/HopStore.tsx`, actions in `store/actions.ts` (through `commit()`), derived logic in `lib/`, UI in `screens/` and `editors/`.

Conventions:

- Keep repositories free of business rules, and keep services free of HTTP.
- Derive values in `lib/` rather than storing them. Keep those functions pure and tested.
- Use `lib/dates.ts` for anything date-related. Never use `toISOString().slice(0, 10)` for "today".
- Comments explain *why*, not *what*. Match the surrounding style: the web app uses no semicolons and the API does.

## Tests

Tests use Node's built-in test runner through `tsx`, next to the code they test (`*.test.ts`).

- **API** (`apps/api`): services, migrations, auth, backups, and restores. `src/test-setup.ts` points every run at an in-memory database and a temporary backup directory, so tests never touch your data.
- **Web** (`apps/web/src/lib`): pure rules for dates, health signals, habits, agenda, skill proof levels, and university logic.
- **Validation** (`packages/validation`): schema edge cases.

Run one file with:

```bash
cd apps/api && yarn tsx --import ./src/test-setup.ts --test src/services/task.service.test.ts
```

Before committing: `yarn typecheck && yarn test && yarn workspace web lint`.

## Versions and Releases

Hop has one version, `MAJOR.MINOR.PATCH`, in the root `package.json`, and every workspace carries the same number. The reasons and the alternatives considered are in [ADR 0002](ADR/0002-versioning-and-releases.md).

### Which Number Goes Up

| Bump | When | Example |
| --- | --- | --- |
| **MAJOR** | Updating needs manual work (a new required setting in `hop.env`, a newer Node, a change to the service), or Hop stops accepting something it accepted before (older backups, a removed feature, a migration that drops data). | |
| **MINOR** | Something new: a feature, screen or field, a migration that only adds, or a new backup format that still restores older backups. | The reading shelf |
| **PATCH** | A fix or polish with nothing new to use: bugs, wording, styling, performance, refactoring. | The dropdown positioning fix |

A release takes the highest bump among its changes. Commit types point to it: `feat` is MINOR, `fix` and `perf` are PATCH, and `feat!` or a `BREAKING CHANGE:` footer is MAJOR. `docs`, `refactor`, `test`, `style`, `build` and `chore` never need a release of their own.

### From Request to Release

1. **Agree first.** Discuss the request, then settle its type, scope, acceptance criteria and target version, and add it to [ROADMAP.md](ROADMAP.md). Only items under Next are built. Anything else that comes up goes to the Backlog.
2. **Branch.** Build each item on its own branch from `master`: `feat/<name>`, `fix/<name>`, `docs/<name>` or `chore/<name>`. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/), as in the history.
3. **Changelog.** In the same branch, add a line under `## [Unreleased]` in [CHANGELOG.md](../CHANGELOG.md), in an `Added`, `Changed`, `Fixed` or `Removed` group. Say what changed for the user, not which files.
4. **Merge** into `master` once the checks pass and the acceptance criteria are met. `master` only holds finished work, so it can be released at any time. Roadmap edits are the exception and may go straight to `master`.
5. **Release** when every Next item is merged, or right away for an urgent fix:

   ```bash
   yarn release minor
   git push origin master v1.1.0
   ```

   `yarn release` only runs on a clean `master` that has everything GitHub has. It builds, tests and lints, sets the version in every `package.json`, moves the Unreleased entries under the new version with today's date, commits `chore(release): v1.1.0` and creates the tag `v1.1.0`. Nothing leaves your machine until you push.
6. **Deploy** on the server with `sudo /opt/hop/deploy/update.sh`, which installs the newest release ([Deployment](DEPLOYMENT.md#updating)). Then update the roadmap: remove what shipped and promote the next version to Next.
7. **Publish** the release to the public mirror ([below](#privacy-and-the-public-mirror)).

## Privacy and the Public Mirror

Hop's code is public; its owner's life is not. This repository is the private source, and a public mirror is published from it at each release ([ADR 0003](ADR/0003-private-source-public-mirror.md)). What may be published, the fiction set for tests and examples, and what to do when the guard refuses are in [Privacy rules](PRIVACY_RULES.md). Read them before changing anything.

**After cloning,** install the hooks once:

```bash
yarn setup-hooks
```

**The guard** (`scripts/guard.mjs`) checks every file that would be published, from the list in `scripts/public.json`: private terms from `docs/private/denylist.txt`, secrets, email addresses, machine details, calendar IDs, card-shaped numbers and links into the private folder. It also warns about amounts and times of day that could be real. It runs before Claude Code writes a file, on every commit (`staged`) and push (`tree`), in CI, before every release and before every publish.

| Command | Checks |
| --- | --- |
| `yarn guard staged` | What is about to be committed (the pre-commit hook) |
| `yarn guard tree [ref]` | Every published file at a commit, `HEAD` by default, by the include list and exceptions committed in it |
| `yarn guard dir <path>` | A built folder, strictly: anything not on the include list is refused too |
| `yarn guard self-test` | Plants a canary for every rule and proves each one is refused |

The denylist exists only in the private repository. Without it the guard stops with a setup error and never skips the check silently, so in the public mirror the tests and typecheck run, and the guard doesn't.

**When the guard refuses,** fix the content: use the fiction set, or make the specific thing data. An exception is an `allow` entry in `scripts/public.json` with its file, its text and why, added only with the owner's yes. Never use `--no-verify`.

**Publishing a release:**

```bash
yarn release patch
git push origin master v1.5.1
yarn mirror publish v1.5.1
```

`yarn mirror publish` builds the public tree from the tag (with the include list committed in it), runs the guard on it, updates the public clone in `../hop-public` (or `MIRROR_DIR`), shows the diff and any warnings, and commits and tags there after you confirm, as the GitHub noreply address. It refuses a dirty working tree, a tag that isn't on `master` or isn't newer than the mirror's newest, a guard refusal, and a clone with local changes. It never pushes: read the diff, then push from `../hop-public` with the command it prints. The clone has a pre-push hook that runs this repository's guard on every commit pushed from it.

**CI:** `.github/workflows/ci.yml` runs the tests and typecheck on every push and pull request, in both repositories. `private-guard.yml`, which is never published, also runs the guard, its self-test and a build of the public tree.

## Troubleshooting

**`Cannot find module '@hop/domain'` (or `@hop/validation`).** Yarn sometimes believes the workspace links exist when they don't. Force a relink:

```bash
rm node_modules/.yarn-state.yml && yarn install
```

**Port 4321 is busy.** Another Hop, often `yarn dev` in another terminal, is running. Stop it, or change `PORT` in `.env` (the Vite proxy follows).

**The web app says the API is unavailable.** Start the API (`yarn workspace @hop/api dev`) and refresh.

**Startup says it cannot baseline the database.** The file has only some of Hop's tables. Restore a backup from `storage/backups`, or move the file aside to start fresh.

**`Refusing to listen on <host>`.** A non-local `HOST` was set before a password exists. Start with `HOST=127.0.0.1`, set the password locally, then change `HOST`.

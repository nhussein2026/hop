# ADR 0003: Private Source, Public Mirror

## Status

Accepted (2026-11-18). Publishing at each release superseded by [ADR 0004](0004-public-snapshot.md) (2026-12-14).

## Context

Hop is built from its owner's own life. Its proposals start from a real week, real money and real plans, and until this decision its tests and examples used real habits, jobs, meetings and amounts. Every future feature will start the same way, because that is what makes Hop useful to the one person who uses it.

Hop's code is also worth publishing: specs before code, ADRs, versioned releases, tests, and a daily-use app built with AI tools from written designs. Publishing it means the owner's life must never reach a public file, not once and not by a slip in a later commit.

Cleaning the repository once doesn't solve that. The question is how to keep it clean while it keeps being built from a real life. This decision answers it with three parts: a separate public copy, automated gates that refuse leaks, and written rules ([Privacy rules](../PRIVACY_RULES.md)) so that people and AI tools design features that don't need the owner's life in the code.

## Decision

- **A private repository is the source of truth.** It keeps the full history, the real planning context in `docs/private/`, and the real data only in the owner's own database.
- **The public repository is a mirror built at each release** by `yarn mirror` (`scripts/mirror.mjs`) from the release tag. It contains only the paths listed in `scripts/public.json`, never `docs/private/`. Each release is one public commit and tag, authored with a GitHub noreply address.
- **The guard (`yarn guard`, `scripts/guard.mjs`) checks every layer**, from the AI write to the publish: a Claude Code hook before every file write, the git pre-commit and pre-push hooks, CI on the private repository, the release preflight, and the mirror's own check. It refuses private terms from a denylist that only the private repository has, secrets, email addresses, machine details, calendar IDs, card-shaped numbers and links into the private folder, and it warns about amounts and times of day that could be real. `yarn guard self-test` plants a canary for every rule and proves each one is refused.
- **Exceptions are written down.** An `allow` entry in `scripts/public.json` names the file, the text and why, and is added only with the owner's yes. A growing allow list is itself a warning at the next release.
- **Publishing never pushes.** The mirror builds, checks and commits locally, shows the diff and the warnings, and prints the push command. Pushing stays the owner's step, after reading the diff.
- **Tests, examples and screenshots use a fiction set** of made-up jobs, people, places and amounts, in the private repository too, because tests are published.
- **Each proposal has two parts:** a public design in `docs/proposals/` and its private context in `docs/private/proposals/`.

## Alternatives Considered

- **Clean this repository once and make it public.** Every push would publish at once, so a single slip in a test or a comment becomes permanent, and forks and caches keep it. Proposals could never again carry their real context. It cleans the past but not the future.
- **Keep the code private and publish only a demo.** A demo shows that the app works, not how it was engineered, which is the reason to publish. Hosting one would also open a single-user app to the internet.
- **Rewrite the history (`git filter-repo`) and publish it.** The private repository stays private, so rewriting it protects nothing, and old commits of the published paths would still carry old test data.
- **`git subtree split` or a filtered history of the public paths.** It republishes every old commit of those paths, including their old tests.
- **Publishing from CI or with Copybara.** CI would need a write token for the public repository and would publish without a human review. Copybara is heavy for one repository. CI checks; it never publishes.
- **A hook manager such as Husky.** Git's own `core.hooksPath` does the job with no dependency.

## Consequences

- The public history is one commit per release, not every commit, so pull requests aren't visible there. The changelog, the release tags and the design docs tell the story instead.
- There are two repositories, one guard and one publishing script to keep working.
- Automation only knows known terms and known shapes. It can't know a new private detail written in ordinary words, so reading each release's diff before pushing stays necessary.
- A new private name (a project, a person, an employer) goes into the private denylist in the same change that first mentions it.
- If something slips into the public repository anyway, its history is generated, so it can be rebuilt without that commit.

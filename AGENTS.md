# Instructions for AI Coding Tools

Hop is a single-user personal app. Its code is public; its owner's life is not.

1. **Read [docs/PRIVACY_RULES.md](docs/PRIVACY_RULES.md) first.** Its decision order applies to everything you write: code, tests, comments, docs and commit messages.
2. **Build only what is under Next in [docs/ROADMAP.md](docs/ROADMAP.md).** Anything else is discussed with the owner first ([ADR 0002](docs/ADR/0002-versioning-and-releases.md)).
3. **Follow [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md):** one branch per item, a changelog line for every change, releases only through `yarn release`.
4. **Before you finish:** `yarn guard tree`, `yarn test`, `yarn typecheck`, and the web `tsc` (`yarn typecheck` skips it).
5. **Never** push, create releases, skip hooks (`--no-verify`), or change the guard's rules or exceptions without the owner's explicit yes.

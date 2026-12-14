# ADR 0004: A Frozen Public Snapshot

## Status

Accepted (2026-12-14). Supersedes the publishing part of [ADR 0003](0003-private-source-public-mirror.md).

## Context

[ADR 0003](0003-private-source-public-mirror.md) made the private repository the source of truth and published a public mirror at every release, with a guard at every layer refusing private terms and shapes. It worked as designed from v1.5.1 to v1.8.0.

ADR 0003 also named its limit: automation only knows known terms and known shapes, and can't refuse a private detail written in ordinary words. Hop is built from its owner's life, so every feature starts from a real need. A proposal can be general in design and fictional in its examples, and still describe that life once its examples keep the shape of the real thing, or once several proposals are read together. A review of the public tree at v1.8.0 found two such proposals. Each new release would add more, and each would need a careful human review on top of the guard.

The reason for publishing, showing how Hop is engineered, is already met by v1.8.0: the architecture, the ADRs, the specs written before code, the tests, the release process and the rules for AI tools are all there. Later releases add features, not proof.

## Decision

- **The public repository is a snapshot of v1.8.0 and isn't updated again.** It is rebuilt once as a single commit from the v1.8.0 tag, without the proposals whose context describes the owner's life, with a README that says it is a snapshot, and then archived.
- **Releases are no longer published.** The release process ends at the private tag and the deploy. `yarn mirror` stays, as a tool for a future snapshot, not a release step.
- **The guard, the include list and the fiction set stay in force** for all code, tests, comments and docs outside `docs/private/`. They cost nothing per change and keep the code publishable without a clean-up.
- **New proposals are written in one private file** in `docs/private/proposals/`. The public `docs/proposals/` keeps its existing designs and gets no new ones.
- **Publishing again is a new decision**, made by a new ADR, with the same review as this snapshot.

## Alternatives Considered

- **Keep publishing at each release (ADR 0003 as is).** Every release would need a human review of meaning, not only terms, and a missed detail is permanent once forked or cached.
- **Publish code only, without proposals.** Code is less revealing, but the features themselves still tell a reader what the owner is doing, and spec-first work loses its evidence.
- **Publish smaller or rarer snapshots.** Each would need the same review; the freeze is simpler and the decision can be revisited.
- **Make the public repository private.** It would remove the main public evidence of how Hop is engineered, while what it contains is consistent with what the owner already says publicly.
- **Freeze without a clean-up.** The two proposals that describe the owner's life would stay public, so the freeze would protect only the future.

## Consequences

- The public repository shows Hop as it was at v1.8.0. Its README says so, and that development continues privately.
- One release step and the two-file proposal rule go away, so planning and releasing take less time.
- The public history is replaced by one commit. Old release pages and tags are gone; nothing outside depended on them.
- The guard keeps running in the private repository, so the code stays in a state that could be published again.
- A future snapshot needs its own review of meaning, as this one had.

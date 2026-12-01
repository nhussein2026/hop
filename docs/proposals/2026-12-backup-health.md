# Proposal: Backup Health

Written 2026-12-01 in a planning chat. This is the hand-off to an implementation chat: the problem, the design, acceptance criteria and what is deliberately not built. Read it whole before changing code. **Version: v1.5.5**, agreed 2026-12-01, released before v1.6.0.

| # | Part | Size |
| --- | --- | --- |
| B1 | [Don't get stuck on a stale lock](#b1-dont-get-stuck-on-a-stale-lock) | Small (deploy script) |
| B2 | [Record every off-site run](#b2-record-every-off-site-run) | Small (deploy script, one setting) |
| B3 | [Show it in Hop](#b3-show-it-in-hop) | Small to medium (API, Settings, Today) |
| B4 | [Docs](#b4-docs) | Small |

## Problem

Hop has two backups:

- **Daily JSON backups**, made by the API itself into `BACKUP_DIR` and listed in Settings → Backup and export.
- **A nightly off-site copy**, made by restic from `deploy/hop-offsite-backup.sh`, started by a systemd timer. It runs outside Hop.

Because the off-site copy runs outside Hop, nothing in Hop knows whether it worked. This failed for real: a restic lock left behind by a run that was interrupted (the machine went to sleep mid-run) made every later run fail for about three weeks. Nothing on screen said so; it was found by hand.

Two gaps:

1. One stale lock blocks every later run.
2. A failed or missing run is invisible.

## B1. Don't Get Stuck on a Stale Lock

- In `deploy/hop-offsite-backup.sh`, run `restic unlock` before `restic backup`.
- Without `--remove-all`, `restic unlock` removes only **stale** locks (left by processes that are no longer running), so it never breaks a run that is in progress. Never use `--remove-all` here.

## B2. Record Every Off-Site Run

- The script writes a small status file in its state directory, `$STATE_DIRECTORY/offsite-status.json` (by default `/var/lib/hop-backup/offsite-status.json`), **atomically** (write a temp file, then `mv`).
- On success:

  ```json
  { "ok": true, "finishedAt": "2026-12-02T03:41:10Z", "lastSuccessAt": "2026-12-02T03:41:10Z", "snapshot": "1a2b3c4d" }
  ```

- On failure, a `trap` writes `ok: false`, `finishedAt`, a short `error`, and **keeps `lastSuccessAt` from the previous file**:

  ```json
  { "ok": false, "finishedAt": "2026-12-03T03:40:02Z", "lastSuccessAt": "2026-12-02T03:41:10Z", "error": "unable to create lock in backend: repository is already locked" }
  ```

- `error` is the last line restic wrote to stderr, at most 200 characters, with **every URL replaced by `<repository>`**. The file never holds the repository address, keys or the password.
- The service already runs as the `hop` account and `StateDirectory=hop-backup` belongs to it, so Hop can read the file without new permissions.
- Hop finds the file through a new optional setting, `OFFSITE_STATUS_FILE`. `deploy/hop.env.example` sets it to `/var/lib/hop-backup/offsite-status.json`. **Unset means off**: in development, or on a server without an off-site copy, nothing about it shows anywhere.

## B3. Show It in Hop

### API

- `GET /api/backups/offsite` (signed in only; never part of the unauthenticated `/api/health`):
  - `{ "configured": false }` when `OFFSITE_STATUS_FILE` is unset.
  - `{ "configured": true, "ok": …, "finishedAt": …, "lastSuccessAt": …, "error": … }` from the file.
  - `{ "configured": true, "ok": null, "problem": "No off-site run recorded yet" }` when the file doesn't exist yet, and `"Can't read the status file"` when it can't be read or parsed.
- The response includes `serverUpSince` (when this Hop process started), for the rule below.

### Settings → Backup and Export

- A line under Backups: **"Off-site copy: last at 03:41 today"**, or **"Off-site copy failed last night: repository is already locked"**, or **"No off-site run recorded yet"**, with a link to the troubleshooting steps in Deployment.

### Today and notifications

A warning in **Needs attention** and in the notifications panel (important category) when either:

- **the last run failed**: "The off-site backup failed last night: …", or
- **the last success is older than 48 hours, and Hop has been running for at least 2 hours**: "No off-site backup for 3 days".

The 2-hour condition matters for a server that is sometimes off: when it comes back, the timer catches up (`Persistent=true`) within minutes, so a warning right after start-up would be noise.

The warning goes away by itself after the next successful run.

## B4. Docs

- `docs/DEPLOYMENT.md`: a "When the off-site backup fails" section: where Hop shows it, `systemctl status hop-offsite-backup`, `journalctl -u hop-offsite-backup -n 50`, and `restic unlock` by hand.
- `deploy/hop.env.example`: `OFFSITE_STATUS_FILE`, with a comment.
- `docs/API.md`: the new route. `README.md`: one phrase in the Settings row.
- `CHANGELOG.md`: a line for the user.

## Acceptance

- A run that meets a stale lock left by an interrupted run succeeds.
- After a successful run, Settings shows its time and Today shows no warning.
- A failing run (a fake `restic` that exits with an error) writes `ok: false`, keeps `lastSuccessAt`, and Today shows the warning on its next refresh.
- The last success is 49 hours old and Hop has run for 3 hours: warning. Hop started 10 minutes ago: no warning yet.
- Without `OFFSITE_STATUS_FILE`, nothing shows anywhere, and the API answers `{ "configured": false }`.
- A fake `restic` that prints a repository URL and a key in its error: the status file contains neither.
- The script is tested with a fake `restic` on `PATH` (success, failure, stale lock), from `node --test` in `scripts/`.
- `yarn guard tree`, `yarn test`, `yarn typecheck` and the web `tsc` pass.

## Not Building

| Idea | Why not |
| --- | --- |
| Email, push or chat alerts | Hop's notifications are in-app only. The warning shows the next time Hop is opened, which is daily. |
| Hop running restic, or reading the restic repository | It would put the repository credentials inside the app. The status file keeps them out. |
| An outside monitoring service (a "dead man's switch") | Hop uses no outside services. Revisit if the server moves somewhere that is rarely looked at. |
| A warning about the daily JSON backups | The API makes them itself whenever it runs, and Settings already lists them. |
| Restoring from the off-site copy inside Hop | Restoring from restic is a rare, manual job; Deployment covers it. |

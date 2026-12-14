#!/usr/bin/env bash
# Nightly off-site copy of Hop's data, run by hop-offsite-backup.timer.
# restic encrypts everything on this server before uploading, so the storage provider
# only ever sees ciphertext. Repository and credentials come from /etc/hop/restic.env.
#
# Every run, successful or not, leaves its result in offsite-status.json in the state directory.
# Hop reads that file (OFFSITE_STATUS_FILE in hop.env) to show the last copy in Settings and to
# warn on Today when a run fails. It never holds the repository's address, keys or the password.
set -euo pipefail

storage="${HOP_STORAGE:-/opt/hop/storage}"
staging="${STATE_DIRECTORY:-/var/lib/hop-backup}"
status_file="$staging/offsite-status.json"

# Each step's output is passed on to the journal and also kept here: the status file needs the
# snapshot ID from standard output and the reason for a failure from standard error.
work=$(mktemp -d)
out="$work/stdout"
err="$work/stderr"
: >"$err"

timestamp() { date -u +%Y-%m-%dT%H:%M:%SZ; }

# Runs one step and keeps a copy of what it printed.
run() {
  local code=0
  "$@" >"$out" 2>"$err" || code=$?
  cat "$out"
  cat "$err" >&2
  return "$code"
}

# Replaces the status file in one step, so Hop never reads half of one.
write_status() {
  printf '%s\n' "$1" >"$status_file.tmp"
  mv -f "$status_file.tmp" "$status_file"
}

# A JSON string, or null when empty. Control characters become spaces.
json_string() {
  local value
  value=$(printf '%s' "$1" | tr '[:cntrl:]' ' ')
  value=${value//\\/\\\\}
  value=${value//\"/\\\"}
  if [ -n "$value" ]; then printf '"%s"' "$value"; else printf 'null'; fi
}

# The previous run's lastSuccessAt, kept when this run fails.
previous_success() {
  [ -f "$status_file" ] || return 0
  sed -nE 's/.*"lastSuccessAt": *"([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z)".*/\1/p' "$status_file" | head -n 1
}

# Hides the repository's address and every credential: first the exact values of the settings
# that hold them, then anything else shaped like a URL.
redact() {
  local line=$1 name value
  for name in $(compgen -e); do
    case "$name" in
      RESTIC_REPOSITORY) ;;
      *KEY*|*SECRET*|*TOKEN*|*PASSWORD*|*ACCOUNT*|*CREDENTIAL*) ;;
      *) continue ;;
    esac
    value=${!name}
    # Very short values would hide ordinary words.
    [ "${#value}" -ge 6 ] || continue
    if [ "$name" = RESTIC_REPOSITORY ]; then line=${line//"$value"/<repository>}; else line=${line//"$value"/<hidden>}; fi
  done
  printf '%s' "$line" | sed -E "s#([A-Za-z0-9]+:)?[A-Za-z][A-Za-z0-9+.-]*://[^[:space:]\"'<>]*[^[:space:]\"'<>.,:;)]#<repository>#g"
}

# The line that says what went wrong. restic often ends with hints (a lock error ends with the
# lock's age and how to remove it), so prefer its "Fatal:" line, then the last line that names an
# error, then simply the last line.
reason() {
  local line
  line=$(grep -E '^Fatal: ' "$err" | tail -n 1 || true)
  [ -n "$line" ] || line=$(grep -iE 'unable to|error|failed|denied' "$err" | tail -n 1 || true)
  [ -n "$line" ] || line=$(grep -vE '^[[:space:]]*$' "$err" | tail -n 1 || true)
  line=$(redact "${line#Fatal: }")
  printf '%s' "${line:0:200}"
}

on_exit() {
  local code=$?
  if [ "$code" != 0 ]; then
    local message last
    message=$(reason || true)
    last=$(previous_success || true)
    write_status "{ \"ok\": false, \"finishedAt\": \"$(timestamp)\", \"lastSuccessAt\": $(json_string "$last"), \"error\": $(json_string "${message:-The off-site backup stopped with exit code $code.}") }" || true
  fi
  rm -rf "$work"
  exit "$code"
}
trap on_exit EXIT
# Without these, bash would end on a signal without running on_exit.
trap 'echo "The off-site backup was stopped before it finished." >"$err"; exit 143' TERM INT HUP

# sqlite3 creates an empty database when the path is wrong, which would back up nothing.
if [ ! -s "$storage/hop.db" ]; then
  echo "No database at $storage/hop.db; nothing backed up." | tee "$err" >&2
  exit 1
fi

# A consistent copy of the live database, safe to take while Hop is writing to it.
run sqlite3 "$storage/hop.db" ".backup '$staging/hop.db'"

# A run that was interrupted (the server slept or lost power) leaves its lock behind, and every
# later run would refuse to start. Without --remove-all, unlock removes only stale locks, never
# the lock of a run that is still going. Never add --remove-all here.
run restic unlock

# The database copy covers everything up to now; the daily JSON backups are what
# Settings → Backup and export → Restore reads.
run restic backup --tag hop "$staging/hop.db" "$storage/backups"
snapshot=$(sed -nE 's/^snapshot ([0-9a-f]+) saved$/\1/p' "$out" | tail -n 1)
run restic forget --tag hop --keep-daily 14 --keep-weekly 8 --keep-monthly 12 --prune

# On Sundays, read back part of the uploaded data to catch silent corruption early.
if [ "$(date +%u)" = 7 ]; then
  run restic check --read-data-subset=10%
fi

finished=$(timestamp)
write_status "{ \"ok\": true, \"finishedAt\": \"$finished\", \"lastSuccessAt\": \"$finished\", \"snapshot\": $(json_string "$snapshot") }"

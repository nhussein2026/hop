// deploy/hop-offsite-backup.sh with a fake restic and sqlite3 on PATH: what each run leaves in the
// status file Hop reads, and that a stale lock no longer blocks every later run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../deploy/hop-offsite-backup.sh', import.meta.url));
const isoSecond = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

// Logs every call. unlock removes locks whose process is gone, like restic without --remove-all.
// backup fails on any remaining lock, or with FAKE_BACKUP_ERROR on standard error.
const fakeRestic = `#!/usr/bin/env bash
printf '%s\\n' "$*" >>"$FAKE_LOG"
locks="$FAKE_REPO/locks"
case "$1" in
  unlock)
    for lock in "$locks"/*; do
      [ -e "$lock" ] || continue
      kill -0 "$(cat "$lock")" 2>/dev/null || rm -f "$lock"
    done
    echo "successfully removed stale locks"
    ;;
  backup)
    if [ -n "\${FAKE_BACKUP_ERROR:-}" ]; then
      printf '%s\\n' "$FAKE_BACKUP_ERROR" >&2
      exit 1
    fi
    for lock in "$locks"/*; do
      [ -e "$lock" ] || continue
      echo "repo already locked, waiting up to 0s for the lock" >&2
      echo "unable to create lock in backend: repository is already locked by PID $(cat "$lock") on server by hop (UID 1000, GID 1000)" >&2
      echo "lock was created at 2026-11-05 03:31:02 (552h10m3s ago)" >&2
      echo "storage ID 1a2b3c4d" >&2
      echo 'the \`unlock\` command can be used to remove stale locks' >&2
      exit 11
    done
    echo "Files:           2 new,     0 changed,     0 unmodified"
    echo "snapshot 1a2b3c4d saved"
    ;;
esac
`;

function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'hop-offsite-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const bin = join(root, 'bin');
  const state = join(root, 'state');
  const storage = join(root, 'storage');
  const repo = join(root, 'repo');
  for (const dir of [bin, state, join(storage, 'backups'), join(repo, 'locks')]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(storage, 'hop.db'), 'not empty');
  writeFileSync(join(bin, 'restic'), fakeRestic);
  writeFileSync(join(bin, 'sqlite3'), '#!/usr/bin/env bash\nexit 0\n');
  chmodSync(join(bin, 'restic'), 0o755);
  chmodSync(join(bin, 'sqlite3'), 0o755);
  const log = join(root, 'restic.log');
  const statusFile = join(state, 'offsite-status.json');

  return {
    state,
    storage,
    locks: join(repo, 'locks'),
    statusFile,
    run(env = {}) {
      writeFileSync(log, '');
      const result = spawnSync('bash', [script], {
        encoding: 'utf8',
        env: { PATH: `${bin}:${process.env.PATH}`, STATE_DIRECTORY: state, HOP_STORAGE: storage, FAKE_LOG: log, FAKE_REPO: repo, ...env },
      });
      return { code: result.status, stderr: result.stderr, calls: readFileSync(log, 'utf8').split('\n').filter(Boolean) };
    },
    status: () => JSON.parse(readFileSync(statusFile, 'utf8')),
  };
}

/** A process ID that was in use a moment ago and isn't any more, like an interrupted run's. */
function finishedPid() {
  return spawnSync('true').pid;
}

test('a successful run clears stale locks first and records its time and snapshot', (t) => {
  const backup = setup(t);
  const { code, calls } = backup.run();

  assert.equal(code, 0);
  assert.equal(calls[0], 'unlock');
  assert.match(calls[1], /^backup --tag hop /);
  assert.ok(calls.every((call) => !call.includes('--remove-all')));
  const status = backup.status();
  assert.equal(status.ok, true);
  assert.match(status.finishedAt, isoSecond);
  assert.equal(status.lastSuccessAt, status.finishedAt);
  assert.equal(status.snapshot, '1a2b3c4d');
  assert.deepEqual(readdirSync(backup.state).filter((name) => name.endsWith('.tmp')), []);
});

test('a lock left by an interrupted run no longer blocks the backup', (t) => {
  const backup = setup(t);
  writeFileSync(join(backup.locks, 'stale'), String(finishedPid()));

  assert.equal(backup.run().code, 0);
  assert.equal(backup.status().ok, true);
  assert.equal(existsSync(join(backup.locks, 'stale')), false);
});

test('the lock of a run that is still going is left alone, and the run fails with the lock error', (t) => {
  const backup = setup(t);
  writeFileSync(join(backup.locks, 'live'), String(process.pid));

  assert.notEqual(backup.run().code, 0);
  assert.equal(existsSync(join(backup.locks, 'live')), true);
  const status = backup.status();
  assert.equal(status.ok, false);
  assert.equal(status.lastSuccessAt, null);
  // The line that names the error, not the hint restic prints last.
  assert.match(status.error, /^unable to create lock in backend: repository is already locked by PID \d+/);
});

test('a failed run records the error and keeps the last success', (t) => {
  const backup = setup(t);
  assert.equal(backup.run().code, 0);
  const lastSuccessAt = backup.status().lastSuccessAt;

  const { code } = backup.run({ FAKE_BACKUP_ERROR: 'open repository\nFatal: unable to save snapshot: no space left on device' });

  assert.notEqual(code, 0);
  const status = backup.status();
  assert.equal(status.ok, false);
  assert.match(status.finishedAt, isoSecond);
  assert.equal(status.lastSuccessAt, lastSuccessAt);
  assert.equal(status.error, 'unable to save snapshot: no space left on device');
  assert.equal('snapshot' in status, false);
});

test('the status file never holds the repository address or a key', (t) => {
  const backup = setup(t);
  // Built at runtime so no scanner mistakes them for real credentials.
  const key = ['wJal', 'rXUtn', 'FEMI', 'K7MDENG', 'bPxRfi', 'CYEXAMPLE'].join('');
  const keyId = ['AK', 'IA', 'IOSFODNN7', 'EXAMPLE'].join('');
  const repository = 's3:https://s3.example.com/hop-bucket/hop';
  const env = { RESTIC_REPOSITORY: repository, AWS_ACCESS_KEY_ID: keyId, AWS_SECRET_ACCESS_KEY: key };

  backup.run({ ...env, FAKE_BACKUP_ERROR: `Fatal: unable to open repository at ${repository}: Access Denied for ${keyId}:${key}, see https://help.example.org/errors?code=403.` });

  const text = readFileSync(backup.statusFile, 'utf8');
  for (const secret of [key, keyId, 'example.com', 'hop-bucket', 'example.org', 's3:']) assert.ok(!text.includes(secret), `status file contains ${secret}`);
  assert.equal(backup.status().error, 'unable to open repository at <repository>: Access Denied for <hidden>:<hidden>, see <repository>.');

  // A repository that isn't shaped like a URL is hidden by its exact value.
  const sftp = 'sftp:storage.example.net:/srv/hop';
  backup.run({ RESTIC_REPOSITORY: sftp, FAKE_BACKUP_ERROR: `Fatal: unable to open repository at ${sftp}: connection refused` });
  assert.equal(backup.status().error, 'unable to open repository at <repository>: connection refused');
});

test('the error is one line of at most 200 characters, safe inside JSON', (t) => {
  const backup = setup(t);
  backup.run({ FAKE_BACKUP_ERROR: `Fatal: a "quoted" \\ path\tand ${'x'.repeat(300)}` });

  const { error } = backup.status();
  assert.equal(error.length, 200);
  assert.match(error, /^a "quoted" \\ path and x+$/);
});

test('without a database the run fails and says why', (t) => {
  const backup = setup(t);
  unlinkSync(join(backup.storage, 'hop.db'));

  const { code, calls } = backup.run();

  assert.notEqual(code, 0);
  assert.deepEqual(calls, []);
  const status = backup.status();
  assert.equal(status.ok, false);
  assert.equal(status.lastSuccessAt, null);
  assert.equal(status.error, `No database at ${backup.storage}/hop.db; nothing backed up.`);
});

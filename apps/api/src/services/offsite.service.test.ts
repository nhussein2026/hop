import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { resolveOffsiteStatusFile } from '../config.js';
import { offsiteService } from './offsite.service.js';

const serverUpSince = '2026-12-02T08:00:00.000Z';

function statusFolder(t: test.TestContext) {
  const folder = mkdtempSync(join(tmpdir(), 'hop-offsite-status-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

test('without OFFSITE_STATUS_FILE there is nothing to report', () => {
  const original = process.env.OFFSITE_STATUS_FILE;
  delete process.env.OFFSITE_STATUS_FILE;

  try {
    assert.deepEqual(offsiteService.status({ serverUpSince }), { configured: false });
    process.env.OFFSITE_STATUS_FILE = '  ';
    assert.deepEqual(offsiteService.status({ serverUpSince }), { configured: false });
  } finally {
    if (original === undefined) delete process.env.OFFSITE_STATUS_FILE;
    else process.env.OFFSITE_STATUS_FILE = original;
  }
});

test('resolveOffsiteStatusFile keeps absolute paths and resolves relative ones from the repository', () => {
  assert.equal(resolveOffsiteStatusFile(''), null);
  assert.equal(resolveOffsiteStatusFile('/var/lib/hop-backup/offsite-status.json'), '/var/lib/hop-backup/offsite-status.json');
  assert.match(resolveOffsiteStatusFile('./storage/offsite-status.json')!, /^\/.*storage[\\/]offsite-status\.json$/);
});

test('a status file that does not exist yet means no run was recorded', (t) => {
  const statusFile = join(statusFolder(t), 'offsite-status.json');

  assert.deepEqual(offsiteService.status({ serverUpSince, statusFile }), { configured: true, serverUpSince, ok: null, problem: 'No off-site run recorded yet' });
});

test('a status file that cannot be read or parsed is reported as unreadable', (t) => {
  const folder = statusFolder(t);
  const unreadable = { configured: true, serverUpSince, ok: null, problem: 'Can’t read the status file' };

  const directory = join(folder, 'a-directory');
  mkdirSync(directory);
  assert.deepEqual(offsiteService.status({ serverUpSince, statusFile: directory }), unreadable);

  const statusFile = join(folder, 'offsite-status.json');
  for (const text of ['', '{ "ok": true, "finishedAt": "2026-12', '[]', '{ "ok": "yes", "finishedAt": "2026-12-02T03:41:10Z", "lastSuccessAt": null }', '{ "ok": true, "finishedAt": "last night", "lastSuccessAt": null }']) {
    writeFileSync(statusFile, text);
    assert.deepEqual(offsiteService.status({ serverUpSince, statusFile }), unreadable, text);
  }

  // Root reads any file, so the permission check only means something for other accounts.
  if (process.getuid?.() !== 0) {
    writeFileSync(statusFile, '{ "ok": true, "finishedAt": "2026-12-02T03:41:10Z", "lastSuccessAt": "2026-12-02T03:41:10Z" }');
    chmodSync(statusFile, 0o000);
    assert.deepEqual(offsiteService.status({ serverUpSince, statusFile }), unreadable);
  }
});

test('a successful run is reported with its time and no error', (t) => {
  const statusFile = join(statusFolder(t), 'offsite-status.json');
  writeFileSync(statusFile, '{ "ok": true, "finishedAt": "2026-12-02T03:41:10Z", "lastSuccessAt": "2026-12-02T03:41:10Z", "snapshot": "1a2b3c4d" }\n');

  assert.deepEqual(offsiteService.status({ serverUpSince, statusFile }), {
    configured: true, serverUpSince, ok: true, finishedAt: '2026-12-02T03:41:10Z', lastSuccessAt: '2026-12-02T03:41:10Z', error: null,
  });
});

test('a failed run keeps the last success and its error, and every request reads the file again', (t) => {
  const statusFile = join(statusFolder(t), 'offsite-status.json');
  writeFileSync(statusFile, '{ "ok": false, "finishedAt": "2026-12-03T03:40:02Z", "lastSuccessAt": "2026-12-02T03:41:10Z", "error": "unable to create lock in backend: repository is already locked" }\n');

  assert.deepEqual(offsiteService.status({ serverUpSince, statusFile }), {
    configured: true, serverUpSince, ok: false, finishedAt: '2026-12-03T03:40:02Z', lastSuccessAt: '2026-12-02T03:41:10Z', error: 'unable to create lock in backend: repository is already locked',
  });

  writeFileSync(statusFile, '{ "ok": false, "finishedAt": "2026-12-04T03:40:02Z", "lastSuccessAt": null }\n');
  assert.deepEqual(offsiteService.status({ serverUpSince, statusFile }), {
    configured: true, serverUpSince, ok: false, finishedAt: '2026-12-04T03:40:02Z', lastSuccessAt: null, error: null,
  });
});

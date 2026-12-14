// Tests for the public mirror. They build throwaway private and public repositories with a synthetic
// denylist of made-up words, so they contain no real private term and pass in the public repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildTree, compareVersions, main, MirrorError, prePushHook, PUBLIC_AUTHOR, PUBLIC_REMOTE, publish, releaseEntries, runCommand } from './mirror.mjs';

const realConfig = fileURLToPath(new URL('./public.json', import.meta.url));
const realGuard = fileURLToPath(new URL('./guard.mjs', import.meta.url));
const folders = [];
test.after(() => folders.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function scratch(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  folders.push(dir);
  return dir;
}

function gitIn(dir, ...args) {
  return execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, encoding: 'utf8' }).trim();
}

function writeFiles(dir, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
}

const changelog = (...versions) => `# Changelog\n\n## [Unreleased]\n\n${versions.map((v) => `## [${v}] - 2026-11-01\n\n### Added\n\n- Release ${v}.\n\n`).join('')}[Unreleased]: https://example.com\n`;

/** A private repository with the real include list, a synthetic denylist and a release v1.0.0. */
function makePrivate() {
  const dir = scratch('hop-mirror-private-');
  gitIn(dir, 'init', '-q', '-b', 'master');
  mkdirSync(join(dir, 'scripts'));
  copyFileSync(realConfig, join(dir, 'scripts', 'public.json'));
  writeFiles(dir, {
    'docs/private/denylist.txt': 'Zorblax\n',
    'docs/private/notes.md': 'Real context.\n',
    'notes/x.md': 'Not on the include list.\n',
    'README.md': '# Hop\n',
    'apps/web/src/a.ts': 'export const a = 1\n',
    '.githooks/pre-commit': '#!/bin/sh\nexit 0\n',
    'CHANGELOG.md': changelog('1.0.0'),
  });
  chmodSync(join(dir, '.githooks/pre-commit'), 0o755);
  gitIn(dir, 'add', '-A');
  gitIn(dir, 'commit', '-q', '-m', 'first');
  gitIn(dir, 'tag', '-a', 'v1.0.0', '-m', 'Hop v1.0.0');
  return dir;
}

/** A new release on master: the changelog section, plus any file changes. */
function release(repo, version, files = {}) {
  writeFiles(repo, { 'CHANGELOG.md': changelog(version, '1.0.0'), ...files });
  gitIn(repo, 'add', '-A');
  gitIn(repo, 'commit', '-q', '-m', `release ${version}`);
  gitIn(repo, 'tag', '-a', `v${version}`, '-m', `Hop v${version}`);
}

/** A command runner that records every command it runs. */
function recorder() {
  const calls = [];
  return { calls, run: (command, args, options) => (calls.push([command, ...args]), runCommand(command, args, options)) };
}

const quiet = () => {};
const yes = async () => true;
const no = async () => false;

test('releaseEntries takes one release section, and compareVersions orders tags', () => {
  assert.equal(releaseEntries(changelog('1.1.0', '1.0.0'), '1.1.0'), '### Added\n\n- Release 1.1.0.');
  assert.equal(releaseEntries(changelog('1.0.0'), '1.0.0'), '### Added\n\n- Release 1.0.0.');
  assert.throws(() => releaseEntries(changelog('1.0.0'), '2.0.0'), MirrorError);
  assert.ok(compareVersions('v1.10.0', 'v1.9.3') > 0);
  assert.equal(compareVersions('v1.5.1', 'v1.5.1'), 0);
  assert.throws(() => compareVersions('1.5.1', 'v1.5.1'), MirrorError);
});

test('build writes only the published files of a ref, with their modes', () => {
  const repo = makePrivate();
  const out = join(scratch('hop-mirror-out-'), 'tree');
  const { files } = buildTree(repo, 'v1.0.0', out);

  assert.deepEqual(files.sort(), ['.githooks/pre-commit', 'CHANGELOG.md', 'README.md', 'apps/web/src/a.ts', 'scripts/public.json']);
  assert.equal(existsSync(join(out, 'docs/private')), false);
  assert.equal(existsSync(join(out, 'notes')), false);
  assert.ok(statSync(join(out, '.githooks/pre-commit')).mode & 0o111, 'the hook stays executable');
  assert.throws(() => buildTree(repo, 'v1.0.0', out), /isn't empty/);
});

test('build uses the include list committed in the ref, not the working copy', () => {
  const repo = makePrivate();
  const config = JSON.parse(readFileSync(join(repo, 'scripts/public.json'), 'utf8'));
  config.include.push('notes');
  writeFileSync(join(repo, 'scripts/public.json'), JSON.stringify(config));

  const out = join(scratch('hop-mirror-out-'), 'tree');
  buildTree(repo, 'v1.0.0', out);
  assert.equal(existsSync(join(out, 'notes')), false);
});

test('the build command stops when the guard refuses the tree', async () => {
  const repo = makePrivate();
  release(repo, '1.0.1', { 'apps/web/src/a.ts': 'export const a = "Zorblax"\n' });
  const logs = [];
  const result = await main(['build', 'v1.0.1', '--out', join(scratch('hop-mirror-out-'), 'tree')], { root: repo, log: (text) => logs.push(text) });

  assert.equal(result.code, 1);
  assert.match(logs.join('\n'), /refused/);
  assert.equal((await main(['build', 'v1.0.0'], { root: repo, log: quiet })).code, 2, 'a missing --out is a usage error');
});

test('publish commits the release as the noreply author, tags it, guards pushes, and never pushes', async () => {
  const repo = makePrivate();
  const clone = join(scratch('hop-mirror-public-'), 'hop-public');
  const { calls, run } = recorder();
  const logs = [];

  assert.equal(await publish({ root: repo, clone, tag: 'v1.0.0', confirm: yes, run, log: (text) => logs.push(text) }), true);

  assert.equal(gitIn(clone, 'log', '-1', '--format=%an <%ae>|%cn <%ce>'), `${PUBLIC_AUTHOR.name} <${PUBLIC_AUTHOR.email}>|${PUBLIC_AUTHOR.name} <${PUBLIC_AUTHOR.email}>`);
  assert.equal(gitIn(clone, 'log', '-1', '--format=%B'), 'Release v1.0.0\n\n### Added\n\n- Release 1.0.0.');
  assert.equal(gitIn(clone, 'cat-file', '-t', 'v1.0.0'), 'tag');
  assert.equal(gitIn(clone, 'tag', '-l', '--format=%(contents)', 'v1.0.0'), 'Hop v1.0.0\n\n### Added\n\n- Release 1.0.0.', 'the tag keeps the changelog headings');
  // The printed release command runs in the clone, because gh reads tag notes only there.
  assert.match(logs.join('\n'), /\(cd .+ && gh release create v1\.0\.0 --verify-tag --notes-from-tag --latest\)/);
  assert.doesNotMatch(logs.join('\n'), /--repo/);
  assert.equal(gitIn(clone, 'remote', 'get-url', 'origin'), PUBLIC_REMOTE);
  assert.equal(gitIn(clone, 'status', '--porcelain'), '');
  assert.ok(existsSync(join(clone, 'README.md')));
  assert.equal(existsSync(join(clone, 'docs/private')), false);

  const hook = join(clone, '.git/hooks/pre-push');
  assert.ok(statSync(hook).mode & 0o111);
  assert.equal(readFileSync(hook, 'utf8'), prePushHook(join(repo, 'scripts', 'guard.mjs')));
  assert.equal(gitIn(clone, 'config', '--local', 'core.hooksPath'), '.git/hooks');

  assert.deepEqual(calls.filter((call) => call.includes('push')), [], 'publish never pushes');
});

test('the next publish replaces the files, so a file removed in private is removed in public', async () => {
  const repo = makePrivate();
  const clone = join(scratch('hop-mirror-public-'), 'hop-public');
  await publish({ root: repo, clone, tag: 'v1.0.0', confirm: yes, log: quiet });
  gitIn(repo, 'rm', '-q', 'apps/web/src/a.ts');
  release(repo, '1.1.0', { 'apps/web/src/b.ts': 'export const b = 2\n' });

  await publish({ root: repo, clone, confirm: yes, log: quiet });
  assert.equal(existsSync(join(clone, 'apps/web/src/a.ts')), false);
  assert.ok(existsSync(join(clone, 'apps/web/src/b.ts')));
  assert.equal(gitIn(clone, 'describe', '--tags'), 'v1.1.0');
  assert.equal(gitIn(clone, 'rev-list', '--count', 'HEAD'), '2', 'one public commit per release');
});

test('declining leaves the public clone as it was', async () => {
  const repo = makePrivate();
  const clone = join(scratch('hop-mirror-public-'), 'hop-public');
  assert.equal(await publish({ root: repo, clone, tag: 'v1.0.0', confirm: no, log: quiet }), false);
  assert.equal(gitIn(clone, 'status', '--porcelain'), '');
  assert.equal(existsSync(join(clone, 'README.md')), false);

  await publish({ root: repo, clone, tag: 'v1.0.0', confirm: yes, log: quiet });
  release(repo, '1.1.0', { 'README.md': '# Hop, changed\n' });
  assert.equal(await publish({ root: repo, clone, tag: 'v1.1.0', confirm: no, log: quiet }), false);
  assert.equal(gitIn(clone, 'status', '--porcelain'), '');
  assert.equal(readFileSync(join(clone, 'README.md'), 'utf8'), '# Hop\n');
  assert.equal(gitIn(clone, 'describe', '--tags'), 'v1.0.0');
});

test('publish refuses a dirty private tree, a missing tag, a tag off master, an older tag, a guard block and a dirty clone', async () => {
  const repo = makePrivate();
  const clone = join(scratch('hop-mirror-public-'), 'hop-public');
  const attempt = (tag) => publish({ root: repo, clone, tag, confirm: yes, log: quiet });

  writeFileSync(join(repo, 'stray.txt'), 'uncommitted\n');
  await assert.rejects(attempt('v1.0.0'), /uncommitted changes/);
  rmSync(join(repo, 'stray.txt'));

  await assert.rejects(attempt('v9.9.9'), /doesn't exist/);
  await assert.rejects(attempt('latest'), /isn't a release tag/);

  gitIn(repo, 'checkout', '-q', '-b', 'side');
  release(repo, '2.0.0');
  gitIn(repo, 'checkout', '-q', 'master');
  await assert.rejects(attempt('v2.0.0'), /isn't on master/);

  await attempt('v1.0.0');
  await assert.rejects(attempt('v1.0.0'), /isn't newer/);

  release(repo, '1.0.1', { 'apps/web/src/a.ts': 'export const a = "Zorblax"\n' });
  await assert.rejects(attempt('v1.0.1'), /guard refused/);
  assert.equal(gitIn(clone, 'status', '--porcelain'), '', 'a refused tree never reaches the clone');

  release(repo, '1.0.2', { 'apps/web/src/a.ts': 'export const a = 2\n' });
  writeFileSync(join(clone, 'local.md'), 'made by hand\n');
  await assert.rejects(attempt('v1.0.2'), /local changes/);
});

test('the public pre-push hook refuses a hand-made commit with a private term', async () => {
  const repo = makePrivate();
  // The hook runs the private repository's own guard, with that repository's denylist.
  copyFileSync(realGuard, join(repo, 'scripts', 'guard.mjs'));
  release(repo, '1.0.1');
  const clone = join(scratch('hop-mirror-public-'), 'hop-public');
  const remote = scratch('hop-mirror-remote-');
  gitIn(remote, 'init', '-q', '--bare');
  await publish({ root: repo, clone, tag: 'v1.0.1', confirm: yes, log: quiet });

  const push = () => {
    try {
      execFileSync('git', ['push', '-q', remote, 'master'], { cwd: clone, stdio: 'pipe' });
      return { code: 0, output: '' };
    } catch (error) {
      return { code: error.status, output: `${error.stdout}${error.stderr}` };
    }
  };
  assert.equal(push().code, 0);
  writeFiles(clone, { 'docs/a.md': 'Zorblax was here.\n' });
  gitIn(clone, 'add', '-A');
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'by hand'], { cwd: clone });
  const refused = push();
  assert.notEqual(refused.code, 0);
  assert.match(refused.output, /docs\/a\.md:1 {2}denylist/);
});

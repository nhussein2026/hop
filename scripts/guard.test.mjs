// Tests for the guard. They use a synthetic denylist of made-up words, so they contain no real
// private term and pass in the public repository too. Fake secrets, addresses and paths are built
// at runtime, so this file never looks like a leak to the guard or to secret scanners.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  allowGrowth, canaryShapes, compileConfig, emailAllowed, globToRegExp, isAllowed, isPublished, looksRandom, parseDenylist, samplesOf, scanFile, SetupError,
} from './guard.mjs';

const guard = fileURLToPath(new URL('./guard.mjs', import.meta.url));
const realConfig = fileURLToPath(new URL('./public.json', import.meta.url));

const DENYLIST = [
  '# synthetic terms for the tests',
  'Zorblax',
  'Quuxly (case)',
  'Blue Fennec',
  'Ölçer, Ğumi',
  're:Fnord-\\d+ => Fnord-12',
  '',
].join('\n');

const config = compileConfig({
  include: ['apps', 'docs', 'README.md', 'yarn.lock', 'db', '.env.example', 'deploy'],
  exclude: ['docs/private/**'],
  warn: [
    { rule: 'money', pattern: '[₺$€]\\s?\\d[\\d.,]*|(?<![\\p{L}\\p{N}.,])\\d[\\d.,]*\\s?(?:TL|USD|EUR)(?![\\p{L}])', paths: ['docs/**', '*.md', 'apps/*/src/**'], skip: ['**/*.test.*'] },
    { rule: 'time-of-day', pattern: '(?<![\\d:.])(?:[01]\\d|2[0-3]):[0-5]\\d(?![\\d:])', paths: ['apps/*/src/**'], skip: ['**/*.test.*'] },
  ],
  allow: [],
});
const context = { config, denylist: parseDenylist(DENYLIST) };

const blocks = (path, text, options) => scanFile({ path, content: text }, context, options).filter((finding) => finding.level === 'block');
const rulesOf = (path, text, options) => blocks(path, text, options).map((finding) => finding.rule);
const warnings = (path, text) => scanFile({ path, content: text }, context).filter((finding) => finding.level === 'warn').map((finding) => finding.rule);

/* ---- Pure rules -------------------------------------------------------------------------------- */

test('globs: * stays in one folder, ** crosses folders', () => {
  assert.ok(globToRegExp('docs/private/**').test('docs/private/a/b.md'));
  assert.ok(globToRegExp('**/*.test.*').test('apps/web/src/lib/day.test.ts'));
  assert.ok(globToRegExp('*.md').test('README.md'));
  assert.ok(!globToRegExp('*.md').test('docs/README.md'));
  assert.ok(globToRegExp('db/migrations/*/snapshot.json').test('db/migrations/20260101000000_x/snapshot.json'));
});

test('include and exclude decide what is published', () => {
  assert.ok(isPublished('apps/api/src/server.ts', config));
  assert.ok(isPublished('README.md', config));
  assert.ok(!isPublished('docs/private/plan.md', config));
  assert.ok(!isPublished('storage/hop.db', config));
  assert.ok(!isPublished('apps-old/x.ts', config), 'a folder name only matches whole segments');
});

test('the denylist matches whole words, case-insensitively unless marked (case)', () => {
  assert.deepEqual(rulesOf('docs/a.md', 'Met ZORBLAX today.'), ['denylist']);
  assert.deepEqual(rulesOf('docs/a.md', 'zorblax'), ['denylist']);
  assert.deepEqual(rulesOf('docs/a.md', 'Zorblaxian and preZorblax are other words.'), []);
  assert.deepEqual(rulesOf('docs/a.md', 'Quuxly'), ['denylist']);
  assert.deepEqual(rulesOf('docs/a.md', 'quuxly is an ordinary word here'), []);
});

test('a phrase on the denylist matches across a line break, and Turkish letters match in any case', () => {
  assert.deepEqual(rulesOf('docs/a.md', 'the Blue\n  Fennec group'), ['denylist']);
  assert.deepEqual(rulesOf('docs/a.md', 'ÖLÇER, ĞUMI'), ['denylist']);
  assert.deepEqual(rulesOf('docs/a.md', 'Ölçer, Ğumiş'), [], 'a longer word is a different word');
});

test('re: lines are regular expressions with a sample', () => {
  const [entry] = parseDenylist('re:Fnord-\\d+ => Fnord-12\n');
  assert.equal(entry.sample, 'Fnord-12');
  assert.deepEqual(rulesOf('docs/a.md', 'see fnord-7'), ['denylist']);
  assert.equal(parseDenylist('re:Fnord-\\d+\n')[0].sample, null);
  assert.throws(() => parseDenylist('re:([unclosed\n'), SetupError);
  assert.throws(() => parseDenylist('# only a comment\n\n'), /has no terms/);
});

test('samples of a term cover its other cases, unless it is case-sensitive', () => {
  const [plain, exact] = parseDenylist('Zorblax\nQuuxly (case)\n');
  assert.deepEqual(samplesOf(plain), ['Zorblax', 'zorblax', 'ZORBLAX']);
  assert.deepEqual(samplesOf(exact), ['Quuxly']);
});

test('the denylist applies to file names too', () => {
  assert.deepEqual(rulesOf('apps/web/src/zorblax.ts', 'export {}'), ['denylist']);
});

test('every secret shape is refused', () => {
  for (const [rule, label, text] of canaryShapes()) {
    assert.ok(rulesOf('apps/api/src/x.ts', text).includes(rule), `${label} should be refused as ${rule}`);
  }
});

test('placeholders, environment lookups and identifiers are not secrets', () => {
  assert.deepEqual(rulesOf('.env.example', 'HOP_API_KEY=your-api-key-here-1234567'), []);
  assert.deepEqual(rulesOf('apps/api/src/x.ts', 'const token = process.env.HOP_TOKEN_2026'), []);
  assert.deepEqual(rulesOf('apps/api/src/x.ts', "sessionTokenColumn: 'session_token_hash_v2'"), []);
  assert.deepEqual(rulesOf('apps/api/src/x.ts', "password: 'correct-horse-battery-staple-9'"), []);
  assert.ok(looksRandom('aZ3kQ9mW2xR7pL5vT1nB'));
  assert.ok(!looksRandom('session_token_hash_v2'));
});

test('secrets are shortened in the output', () => {
  const [, , text] = canaryShapes().find(([, label]) => label.startsWith('GitHub token (ghp_)'));
  const [finding] = blocks('apps/api/src/x.ts', text);
  assert.equal(finding.rule, 'secret');
  assert.ok(finding.match.length > 30);
  const run = cli(makeRepo({ 'apps/x.ts': text }), ['dir', '.'], { cwdDir: true });
  assert.ok(!run.stdout.includes(finding.match), 'the full token is never printed');
});

test('only example and GitHub noreply addresses are published', () => {
  const at = '@';
  assert.deepEqual(rulesOf('docs/a.md', `mail someone${at}gmail.com`), ['email']);
  assert.deepEqual(rulesOf('docs/a.md', `mail user${at}example.com or a${at}mail.example.org`), []);
  assert.ok(emailAllowed(`12345+someone${at}users.noreply.github.com`));
  assert.ok(!emailAllowed(`someone${at}example.co`));
  assert.deepEqual(rulesOf('yarn.lock', '"@types/node@npm:24.0.0":'), [], 'package names are not addresses');
});

test('local paths, tailnet names and IP addresses are refused; placeholders pass', () => {
  const home = `/${'home'}/someone`;
  assert.deepEqual(rulesOf('docs/a.md', `cd ${home}/code`), ['machine']);
  assert.deepEqual(rulesOf('docs/a.md', `cd /${'mnt'}/data`), ['machine']);
  assert.deepEqual(rulesOf('docs/a.md', 'see https://example.com/home/page and /opt/hop'), []);
  assert.deepEqual(rulesOf('docs/a.md', `https://hop.${'tail' + '9999'}.ts.net`), ['machine']);
  assert.deepEqual(rulesOf('docs/a.md', 'https://hop.<your-tailnet>.ts.net and hop.example.ts.net'), []);
  assert.deepEqual(rulesOf('docs/a.md', `server ${[10, 0, 0, 7].join('.')}.`), ['machine'], 'an address at the end of a sentence');
  assert.deepEqual(rulesOf('docs/a.md', 'listen on 127.0.0.1 or 0.0.0.0, version 1.2.3, not 999.1.1.1'), []);
});

test('calendar event links are refused', () => {
  assert.deepEqual(rulesOf('apps/web/src/x.ts', `https://calendar.google.com/calendar/event?${'tm' + 'eid'}=abc`), ['calendar']);
});

test('card-shaped numbers are refused, but not timestamps, SVG paths or lockfiles', () => {
  const card = ['4111', '1111', '1111', '1111'];
  assert.deepEqual(rulesOf('apps/web/src/x.ts', card.join(' ')), ['card']);
  assert.deepEqual(rulesOf('apps/web/src/x.ts', card.join('-')), ['card']);
  assert.deepEqual(rulesOf('apps/web/src/x.ts', card.join('')), ['card']);
  assert.deepEqual(rulesOf('docs/a.md', 'the migration 20261007074606_initial at 1729000000000'), []);
  assert.deepEqual(rulesOf('apps/web/src/x.ts', '<path d="M3 10 0-8 5-14 15-14 0 10-6 15-14 15" />'), []);
  assert.deepEqual(rulesOf('yarn.lock', card.join('')), []);
});

test('path rules refuse data, environment and large files, and strict mode refuses unlisted paths', () => {
  assert.deepEqual(rulesOf('apps/api/hop.db', ''), ['path']);
  assert.deepEqual(rulesOf('deploy/hop.env', 'X=1'), ['path']);
  assert.deepEqual(rulesOf('deploy/hop.env.example', 'X=1'), []);
  assert.deepEqual(rulesOf('.env.example', 'PORT=4321'), []);
  assert.deepEqual(rulesOf('docs/big.md', 'a'.repeat(1024 * 1024 + 1)), ['size']);
  assert.deepEqual(rulesOf('docs/private/plan.md', 'x', { strict: true }), ['path']);
  assert.deepEqual(rulesOf('notes/x.md', 'x', { strict: true }), ['path']);
  assert.deepEqual(rulesOf('notes/x.md', 'x'), [], 'outside strict mode, only published paths are scanned at all');
});

test('warnings are printed but never block, and skip test files', () => {
  assert.deepEqual(warnings('docs/a.md', 'Rent is 10,000 TL, or €20.'), ['money', 'money']);
  assert.deepEqual(warnings('apps/web/src/lib/x.test.ts', 'rent 10,000 TL'), []);
  assert.deepEqual(warnings('apps/web/src/lib/x.ts', "const start = '09:30'"), ['time-of-day']);
  assert.deepEqual(warnings('apps/web/src/lib/x.ts', "const ratio = '16:9:4'"), []);
  assert.deepEqual(rulesOf('docs/a.md', 'Rent is 10,000 TL.'), []);
});

test('a link into the private folder is refused; naming the folder is not', () => {
  // Built here, so this file has no link into the private folder of its own.
  const dir = ['private', ''].join('/');
  assert.deepEqual(rulesOf('docs/ROADMAP.md', `| Fix | [P1](${dir}proposals/x.md#p1) |`), ['private-link']);
  assert.deepEqual(rulesOf('docs/a.md', `See [the plan](../${dir}plan.md).`), ['private-link']);
  assert.deepEqual(rulesOf('docs/a.md', `[the plan]: <docs/${dir}plan.md>`), ['private-link']);
  assert.deepEqual(rulesOf('apps/web/src/a.tsx', `<a href="/docs/${dir}x.md">x</a>`), ['private-link']);
  assert.deepEqual(rulesOf('docs/a.md', `[x](https://github.com/someone/hop/blob/master/docs/${dir}x.md)`), ['private-link']);
  assert.equal(blocks('docs/a.md', `[P1](${dir}proposals/x.md)`)[0]?.match, `${dir}proposals/x.md`);

  assert.deepEqual(rulesOf('docs/a.md', 'Real context goes in `docs/private/`, which is never published.'), []);
  assert.deepEqual(rulesOf('docs/a.md', '[the design](proposals/x.md), [a repo](https://github.com/someone/hop-private)'), []);
});

test('the real time-of-day warning skips midnight, end of day and the one file of default times', () => {
  const real = { config: compileConfig(JSON.parse(readFileSync(realConfig, 'utf8'))), denylist: parseDenylist(DENYLIST) };
  const times = (path, text) => scanFile({ path, content: text }, real).filter((finding) => finding.rule === 'time-of-day').map((finding) => finding.match);

  assert.deepEqual(times('apps/web/src/lib/x.ts', "const a = '00:00', b = '24:00', c = '23:59'"), []);
  assert.deepEqual(times('apps/web/src/lib/x.ts', "const start = '09:30', end = '23:58'"), ['09:30', '23:58']);
  assert.deepEqual(times('packages/domain/src/time.ts', "export const NEW_SLOT = { start: '09:00', end: '10:00' }"), []);
  assert.deepEqual(times('packages/domain/src/task.ts', "const start = '09:00'"), ['09:00']);
});

test('an allow entry clears only the match its text covers', () => {
  const allowing = { ...context, config: compileConfig({ include: ['docs'], allow: [{ path: 'docs/a.md', text: 'Zorblax Street', why: 'a public place in the docs' }] }) };
  const found = (text) => scanFile({ path: 'docs/a.md', content: text }, allowing).map((finding) => finding.match);
  assert.deepEqual(found('Meet on Zorblax Street.'), []);
  assert.deepEqual(found('Meet on Zorblax Street, then Zorblax.'), ['Zorblax']);
  assert.deepEqual(scanFile({ path: 'docs/b.md', content: 'Zorblax Street' }, allowing).length, 1, 'only in its own path');
  assert.ok(!isAllowed({ path: 'docs/a.md', line: 1, col: 1, match: 'x', lineText: 'x', rule: 'email' }, []));
});

test('allow entries need a path, a text and a reason', () => {
  assert.throws(() => compileConfig({ include: ['docs'], allow: [{ path: 'docs/a.md', text: 'x' }] }), /needs a "path", a "text" and a "why"/);
  assert.throws(() => compileConfig({ include: [] }), /must list what is published/);
  assert.throws(() => compileConfig({ include: ['docs'], warn: [{ rule: 'x', pattern: '(' }] }), SetupError);
});

test('a growing allow list is a warning to review', () => {
  const grown = compileConfig({ include: ['docs'], allow: [{ path: 'docs/a.md', text: 'x', why: 'reviewed' }] });
  assert.equal(allowGrowth('{"include":["docs"],"allow":[]}', grown)[0].rule, 'allow-grew');
  assert.equal(allowGrowth(null, grown).length, 1, 'no config at the last release counts as none');
  assert.deepEqual(allowGrowth(JSON.stringify({ include: ['docs'], allow: [{}] }), grown), []);
});

/* ---- The command line, in throwaway repositories ----------------------------------------------- */

const repos = [];
test.after(() => repos.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function gitIn(dir, ...args) {
  return execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, encoding: 'utf8' });
}

/** A git repository with the real include list, the synthetic denylist and the given files. */
function makeRepo(files = {}, { denylist = DENYLIST } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'hop-guard-test-'));
  repos.push(dir);
  gitIn(dir, 'init', '-q');
  mkdirSync(join(dir, 'scripts'));
  copyFileSync(realConfig, join(dir, 'scripts', 'public.json'));
  if (denylist !== null) writeFiles(dir, { 'docs/private/denylist.txt': denylist });
  writeFiles(dir, files);
  return dir;
}

function writeFiles(dir, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
}

function cli(root, args, { input, cwdDir = false } = {}) {
  const run = spawnSync(process.execPath, [guard, ...args.map((arg) => (arg === '.' && cwdDir ? root : arg))], { cwd: root, encoding: 'utf8', input, env: { ...process.env, HOP_GUARD_ROOT: root } });
  return { code: run.status, stdout: run.stdout, stderr: run.stderr };
}

test('a missing denylist is a setup error (exit 2), never a silent pass', () => {
  const repo = makeRepo({ 'README.md': 'Hello\n' }, { denylist: null });
  gitIn(repo, 'add', '-A');
  gitIn(repo, 'commit', '-q', '-m', 'init');
  for (const args of [['tree'], ['staged'], ['dir', repo], ['self-test']]) {
    const run = cli(repo, args);
    assert.equal(run.code, 2, `${args[0]} should exit 2`);
    assert.match(run.stderr, /denylist\.txt is missing/);
  }
  const hook = cli(repo, ['hook'], { input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: join(repo, 'README.md'), content: 'hi' } }) });
  assert.equal(hook.code, 2);
});

test('staged checks what is staged, not the working copy', () => {
  const repo = makeRepo({ 'README.md': 'Hello\n' });
  gitIn(repo, 'add', 'README.md');
  writeFileSync(join(repo, 'README.md'), 'Hello Zorblax\n');
  assert.equal(cli(repo, ['staged']).code, 0, 'the private term is only in the working copy');

  gitIn(repo, 'add', 'README.md');
  writeFileSync(join(repo, 'README.md'), 'Hello\n');
  const run = cli(repo, ['staged']);
  assert.equal(run.code, 1, 'the private term is staged');
  assert.match(run.stdout, /README\.md:1 {2}denylist {2}Zorblax {2}→ use the fiction set/);
});

test('staged ignores files that are never published', () => {
  const repo = makeRepo({ 'docs/private/notes.md': 'Zorblax\n', 'notes/x.md': 'Zorblax\n' });
  gitIn(repo, 'add', '-A');
  assert.equal(cli(repo, ['staged']).code, 0);
});

test('tree checks the published files at a commit', () => {
  const repo = makeRepo({ 'apps/web/src/a.ts': 'export const a = 1\n', 'docs/private/notes.md': 'Zorblax\n' });
  gitIn(repo, 'add', '-A');
  gitIn(repo, 'commit', '-q', '-m', 'clean');
  const clean = gitIn(repo, 'rev-parse', 'HEAD').trim();
  writeFileSync(join(repo, 'apps/web/src/a.ts'), 'export const a = "Zorblax"\n');
  gitIn(repo, 'commit', '-q', '-am', 'leak');

  assert.equal(cli(repo, ['tree']).code, 1);
  assert.equal(cli(repo, ['tree', clean]).code, 0);
  const missing = cli(repo, ['tree', 'no-such-ref']);
  assert.equal(missing.code, 2);
});

test('tree judges a commit by the include list and allow entries committed in it', () => {
  const repo = makeRepo({ 'docs/a.md': 'Zorblax lives here.\n' });
  gitIn(repo, 'add', '-A');
  gitIn(repo, 'commit', '-q', '-m', 'leak');
  assert.equal(cli(repo, ['tree']).code, 1);

  // An exception written in the working tree but never committed doesn't change the verdict. Its
  // text overlaps the match without repeating the term, or the config would be refused itself.
  const config = JSON.parse(readFileSync(join(repo, 'scripts', 'public.json'), 'utf8'));
  config.allow.push({ path: 'docs/a.md', text: 'x lives here', why: 'a test exception' });
  writeFileSync(join(repo, 'scripts', 'public.json'), JSON.stringify(config));
  const local = cli(repo, ['tree']);
  assert.equal(local.code, 1, local.stdout);
  assert.match(local.stdout, /docs\/a\.md:1 {2}denylist/);

  // Committed, it does.
  gitIn(repo, 'commit', '-q', '-am', 'reviewed exception');
  assert.equal(cli(repo, ['tree']).code, 0);
});

test('dir refuses files outside the include list, private folders, and leaks', () => {
  const repo = makeRepo();
  const tree = mkdtempSync(join(tmpdir(), 'hop-guard-tree-'));
  repos.push(tree);
  writeFiles(tree, { 'README.md': 'Hop\n', 'apps/a.ts': 'ok\n' });
  assert.equal(cli(repo, ['dir', tree]).code, 0);

  writeFiles(tree, { 'docs/private/x.md': 'notes\n', 'extra/y.md': 'y\n', '.git/HEAD': 'skipped\n', 'node_modules/z/index.js': 'skipped\n' });
  const run = cli(repo, ['dir', tree]);
  assert.equal(run.code, 1);
  assert.match(run.stdout, /docs\/private\/x\.md {2}path \(an excluded path\)/);
  assert.match(run.stdout, /extra\/y\.md {2}path \(not on the include list\)/);
  assert.doesNotMatch(run.stdout, /node_modules|\.git\/HEAD/);
});

test('hook refuses a Write or an Edit of a published file, with exit 2 and the reason', () => {
  const repo = makeRepo({ 'apps/web/src/a.test.ts': 'old\n' });
  mkdirSync(join(repo, '.git', 'x'), { recursive: true });
  const write = cli(repo, ['hook'], { input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: join(repo, 'apps/web/src/a.test.ts'), content: 'const job = "Zorblax"\n' } }) });
  assert.equal(write.code, 2);
  assert.match(write.stderr, /refused this write to apps\/web\/src\/a\.test\.ts/);
  assert.match(write.stderr, /line 1 of the new text {2}denylist {2}Zorblax/);

  const edit = cli(repo, ['hook'], { input: JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: join(repo, 'apps/web/src/a.test.ts'), old_string: 'old', new_string: 'Blue Fennec' } }) });
  assert.equal(edit.code, 2);

  const multi = cli(repo, ['hook'], { input: JSON.stringify({ tool_name: 'MultiEdit', tool_input: { file_path: join(repo, 'README.md'), edits: [{ old_string: 'a', new_string: 'fine' }, { old_string: 'b', new_string: 'zorblax' }] } }) });
  assert.equal(multi.code, 2);

  const fine = cli(repo, ['hook'], { input: JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: join(repo, 'apps/web/src/a.test.ts'), old_string: 'old', new_string: 'Acme' } }) });
  assert.equal(fine.code, 0);
});

test('hook lets writes into docs/private, unpublished paths and other folders through', () => {
  const repo = makeRepo();
  const outside = mkdtempSync(join(tmpdir(), 'hop-guard-outside-'));
  repos.push(outside);
  for (const file_path of [join(repo, 'docs/private/proposals/x.md'), join(repo, 'notes/x.md'), join(outside, 'x.md')]) {
    const run = cli(repo, ['hook'], { input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path, content: 'Zorblax\n' } }) });
    assert.equal(run.code, 0, file_path);
  }
});

test('self-test passes with a working denylist', () => {
  const run = cli(makeRepo(), ['self-test']);
  assert.equal(run.code, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /canaries were refused/);
});

test('self-test fails for a re: line without a sample, or one whose sample gets through', () => {
  const noSample = cli(makeRepo({}, { denylist: 'Zorblax\nre:Fnord-\\d+\n' }), ['self-test']);
  assert.equal(noSample.code, 1);
  assert.match(noSample.stdout, /has no sample/);

  const wrong = cli(makeRepo({}, { denylist: 'Zorblax\nre:Fnord-\\d+ => Fnord-x\n' }), ['self-test']);
  assert.equal(wrong.code, 1);
  assert.match(wrong.stdout, /Got through: .*re:Fnord/);
});

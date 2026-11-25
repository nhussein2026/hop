// The guard: refuses private terms, secrets, email addresses and machine details in every file
// that Hop publishes. Every layer uses it (the Claude Code hook, git hooks, CI, `yarn release`,
// `yarn mirror`), so the rules live in one place. Why and how: docs/ADR/0003. The rules for people
// and AI tools: docs/PRIVACY_RULES.md.
//
//   yarn guard staged         staged content of published paths (the pre-commit hook)
//   yarn guard tree [ref]     published paths at a commit, default HEAD (pre-push, CI, release)
//   yarn guard dir <path>     every file in a folder: a built public tree or a public clone
//   yarn guard hook           Claude Code's PreToolUse JSON on stdin
//   yarn guard self-test      plants every denylist term and secret shape; fails if one gets through
//
// Exit codes: 0 clean (warnings may print), 1 blocked, 2 a setup error (no denylist, a bad
// pattern). `hook` exits 2 for both, because that is how Claude Code is told to refuse a write.
//
// What is published comes from scripts/public.json, which scripts/mirror.mjs reads too, so what is
// checked and what is published can't drift apart. The private terms are in
// docs/private/denylist.txt, which only the private repository has.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CONFIG_PATH = 'scripts/public.json';
export const DENYLIST_PATH = 'docs/private/denylist.txt';
export const MAX_BYTES = 1024 * 1024;
const RULES_DOC = 'docs/PRIVACY_RULES.md';

/** A problem with the guard's own set-up. It never skips a check silently; it stops instead. */
export class SetupError extends Error {}

/* ---- Paths ------------------------------------------------------------------------------------ */

/** `*` stays within one folder, `**` crosses folders, `?` is one character. */
export function globToRegExp(glob) {
  let source = '';
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (char === '*' && glob[i + 1] === '*') {
      i++;
      if (glob[i + 1] === '/') {
        i++;
        source += '(?:.*/)?';
      } else {
        source += '.*';
      }
    } else if (char === '*') {
      source += '[^/]*';
    } else if (char === '?') {
      source += '[^/]';
    } else {
      source += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}$`);
}

/** A pattern without wildcards names a file, or a folder and everything in it. */
export function pathMatcher(pattern) {
  if (/[*?]/.test(pattern)) {
    const regex = globToRegExp(pattern);
    return (path) => regex.test(path);
  }
  const folder = pattern.replace(/\/+$/, '');
  return (path) => path === folder || path.startsWith(`${folder}/`);
}

export function isPublished(path, config) {
  return config.include.some((matches) => matches(path)) && !config.exclude.some((matches) => matches(path));
}

const FORBIDDEN_FILES = [
  [/(?:^|\/)[^/]+\.(?:db|db-wal|db-shm|sqlite|sqlite3)$/i, 'a database file'],
  [/(?:^|\/)(?:\.env|[^/]+\.env)(?:\.[^/]+)?$/i, 'an environment file (only *.example files are published)', /\.example$/i],
  [/^(?:storage|data)\//, "Hop's runtime data (storage/, data/)"],
  [/(?:^|\/)cookies\.txt$/i, 'a cookie file'],
  [/(?:^|\/)(?:id_rsa|id_ecdsa|id_ed25519)(?:\.pub)?$|\.(?:pem|key|p12|pfx)$/i, 'a key file'],
];

/* ---- Configuration and denylist ---------------------------------------------------------------- */

function compilePattern(source, flags, where) {
  try {
    return new RegExp(source, flags);
  } catch (error) {
    throw new SetupError(`${where}: ${error.message}`);
  }
}

/** scripts/public.json, with its patterns compiled. */
export function compileConfig(json, where = CONFIG_PATH) {
  const bad = (message) => new SetupError(`${where}: ${message}`);
  if (!Array.isArray(json.include) || !json.include.length) throw bad('"include" must list what is published.');
  const exclude = json.exclude ?? [];
  const warn = json.warn ?? [];
  const allow = json.allow ?? [];
  if (!Array.isArray(exclude) || !Array.isArray(warn) || !Array.isArray(allow)) throw bad('"exclude", "warn" and "allow" must be lists.');
  allow.forEach((entry, index) => {
    if (!entry || typeof entry.path !== 'string' || typeof entry.text !== 'string' || !entry.text || typeof entry.why !== 'string' || !entry.why.trim()) {
      throw bad(`allow[${index}] needs a "path", a "text" and a "why".`);
    }
  });
  return {
    include: json.include.map(pathMatcher),
    exclude: exclude.map(pathMatcher),
    warn: warn.map((rule, index) => {
      if (!rule.rule || !rule.pattern) throw bad(`warn[${index}] needs a "rule" and a "pattern".`);
      return {
        rule: rule.rule,
        regex: compilePattern(rule.pattern, `gu${rule.flags ?? ''}`, `${where}: warn "${rule.rule}"`),
        paths: (rule.paths ?? ['**']).map(pathMatcher),
        skip: (rule.skip ?? []).map(pathMatcher),
        fix: rule.fix ?? 'check that this is not private',
      };
    }),
    allow: allow.map((entry) => ({ ...entry, matches: pathMatcher(entry.path) })),
    allowCount: allow.length,
  };
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const WORD_START = '(?<![\\p{L}\\p{N}_])';
const WORD_END = '(?![\\p{L}\\p{N}_])';

/**
 * docs/private/denylist.txt: one term per line, whole words, case-insensitive unless the line ends
 * in "(case)". "re:PATTERN => sample" is a regular expression with a sample it must match.
 */
export function parseDenylist(text, where = DENYLIST_PATH) {
  const entries = [];
  text.normalize('NFC').split(/\r?\n/).forEach((raw, index) => {
    let line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const at = `${where}:${index + 1}`;
    const caseSensitive = /\s\(case\)$/.test(line);
    if (caseSensitive) line = line.replace(/\s+\(case\)$/, '');
    const flags = caseSensitive ? 'gu' : 'giu';
    if (line.startsWith('re:')) {
      const body = line.slice(3);
      const split = body.indexOf(' => ');
      const pattern = (split === -1 ? body : body.slice(0, split)).trim();
      const sample = split === -1 ? null : body.slice(split + 4).trim() || null;
      if (!pattern) throw new SetupError(`${at}: "re:" has no pattern.`);
      entries.push({ at, label: `re:${pattern}`, regex: compilePattern(pattern, flags, at), sample, caseSensitive, isPattern: true });
      return;
    }
    const source = escapeRegExp(line).replace(/\s+/g, '\\s+');
    entries.push({ at, label: line, term: line, regex: compilePattern(`${WORD_START}${source}${WORD_END}`, flags, at), sample: null, caseSensitive, isPattern: false });
  });
  if (!entries.length) throw new SetupError(`${where} has no terms, so the guard would check nothing.`);
  return entries;
}

function parseConfig(text, where) {
  let json;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new SetupError(`${where} isn't valid JSON: ${error.message}`);
  }
  return compileConfig(json, where);
}

/** The denylist always comes from the working tree: the newest list is the strictest. */
function loadDenylist(root) {
  const denylistFile = join(root, DENYLIST_PATH);
  if (!existsSync(denylistFile)) {
    throw new SetupError(`${DENYLIST_PATH} is missing, so private terms can't be checked. It exists only in the private repository; the guard never skips it silently.`);
  }
  return parseDenylist(readFileSync(denylistFile, 'utf8'));
}

/** The rules for the working tree: its own scripts/public.json and the denylist. */
export function loadContext(root) {
  const configFile = join(root, CONFIG_PATH);
  if (!existsSync(configFile)) throw new SetupError(`${CONFIG_PATH} is missing, so the guard doesn't know what is published.`);
  return { root, config: parseConfig(readFileSync(configFile, 'utf8'), CONFIG_PATH), denylist: loadDenylist(root) };
}

/**
 * The rules for a commit: the scripts/public.json committed in it, so an uncommitted change to the
 * include list or the allow entries can't change how a commit is judged, and the denylist from the
 * working tree.
 */
export function contextAt(root, ref) {
  try {
    git(root, ['rev-parse', '--verify', '--quiet', `${ref}^{tree}`], { stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    throw new SetupError(`"${ref}" isn't a commit in this repository.`);
  }
  const text = configAt(root, ref);
  if (text === null) throw new SetupError(`${CONFIG_PATH} isn't in ${ref}, so the guard doesn't know what is published there.`);
  return { root, config: parseConfig(text, `${ref}:${CONFIG_PATH}`), denylist: loadDenylist(root) };
}

/* ---- Content rules ----------------------------------------------------------------------------- */

const FIX = {
  denylist: `use the fiction set (${RULES_DOC}); real context goes in docs/private/`,
  secret: 'remove it and revoke it; tests build fake secrets at runtime',
  email: 'use user@example.com',
  machine: 'use a placeholder: /opt/hop, <your-tailnet>.ts.net, 127.0.0.1',
  calendar: 'use a made-up invitation built in the test, never a real one',
  card: 'use a short made-up number; Hop never stores card or account numbers',
  'private-link': 'link to the public version in docs/proposals/, or name the folder without linking into it',
};

const SECRET_SHAPES = [
  ['private key', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/g],
  ['GitHub token', /(?<![A-Za-z0-9])gh[poursh]_[A-Za-z0-9]{36,}/g],
  ['GitHub token', /(?<![A-Za-z0-9])github_pat_[A-Za-z0-9_]{22,}/g],
  ['Anthropic key', /(?<![A-Za-z0-9])sk-ant-[A-Za-z0-9_-]{20,}/g],
  ['API key', /(?<![A-Za-z0-9-])sk-(?!ant-)(?:proj-|live-)?[A-Za-z0-9_]{20,}/g],
  ['AWS key', /(?<![A-Za-z0-9])(?:AKIA|ASIA)[0-9A-Z]{16}(?![A-Za-z0-9])/g],
  ['Tailscale key', /(?<![A-Za-z0-9])tskey-[A-Za-z0-9-]{10,}/g],
  ['Slack token', /(?<![A-Za-z0-9])xox[abposr]-[A-Za-z0-9-]{10,}/g],
  ['Google API key', /(?<![A-Za-z0-9])AIza[0-9A-Za-z_-]{35}/g],
  ['JWT', /(?<![A-Za-z0-9])eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g],
];

// A name containing KEY, SECRET, TOKEN or PASSWORD, given a value that is long and random.
// Each pattern starts only where a run of its characters starts, so a long run can't make it slow.
const ASSIGNMENT = /(?<![A-Za-z0-9_])[A-Za-z0-9_]*(?:key|secret|token|password|passwd)[A-Za-z0-9_]*["']?\s*[:=]\s*(["'`]?)([A-Za-z0-9+/=_.~-]{16,})\1/gi;
const PLACEHOLDER = /your[-_]|<|>|example|change[-_]?me|placeholder|x{4,}|\.\.\./i;

function entropy(text) {
  const counts = new Map();
  for (const char of text) counts.set(char, (counts.get(char) ?? 0) + 1);
  let bits = 0;
  for (const count of counts.values()) bits -= (count / text.length) * Math.log2(count / text.length);
  return bits;
}

/** Random-looking: letters and digits, no word structure, and high entropy. */
export function looksRandom(value) {
  if (PLACEHOLDER.test(value)) return false;
  if (!/\d/.test(value) || !/[A-Za-z]/.test(value)) return false;
  // Words, numbers and words with a number (hash_v2) are identifiers, not secrets.
  if (value.split(/[-_.]/).every((part) => /^(?:[A-Z]?[a-z]+\d*|[A-Z]+\d*|\d+)$/.test(part))) return false;
  return entropy(value) >= 3.3;
}

const EMAIL = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;
export function emailAllowed(address) {
  const lower = address.toLowerCase();
  const domain = lower.slice(lower.lastIndexOf('@') + 1);
  if (['example.com', 'example.org'].some((allowed) => domain === allowed || domain.endsWith(`.${allowed}`))) return true;
  return domain === 'users.noreply.github.com' || lower === 'noreply@github.com';
}

const LOCAL_PATH = /(?<![\w.~-])\/(?:home|mnt|Users)\/[^\s'"`<>)\]}]+/g;
const TAILNET = /(?<![A-Za-z0-9<>_.-])(?:[A-Za-z0-9<>_-]+\.)+ts\.net(?![A-Za-z0-9-])/g;
const tailnetAllowed = (name) => /(?:^|\.)(?:<your-tailnet>|example)\.ts\.net$/.test(name);
const IPV4 = /(?<!\d|\d\.)(?:\d{1,3}\.){3}\d{1,3}(?!\d|\.\d)/g;
const ipv4Allowed = (ip) => ip === '127.0.0.1' || ip === '0.0.0.0' || ip.split('.').some((part) => Number(part) > 255);
// Built from pieces, so this file doesn't contain the link parameter it refuses.
const CALENDAR = [new RegExp(['tm', 'eid='].join(''), 'gi'), /[?&]eid=[A-Za-z0-9_-]{16,}/g];
// 13 or more digits, together or in groups of three or more split by single spaces or dashes: the
// shape Hop refuses at runtime, without the short groups of SVG paths and coordinates.
/**
 * A link into the private folder: a Markdown link or reference, or an HTML href or src, whose target
 * has a `private/` path segment. Naming the folder in prose is fine; a link into it breaks in the
 * public copy and shows private file names.
 */
const PRIVATE_LINK = /(?:\]\(\s*<?|^[ \t]*\[[^\]\n]+\]:[ \t]*<?|\b(?:href|src)[ \t]*=[ \t]*["']?)((?:[^\s)"'<>]*\/)?private\/[^\s)"'<>]*)/gim;

const CARD = /(?<![\d.])\d{3,}(?:[ -]\d{3,})*(?![\d])/g;
const digitCount = (text) => text.replace(/\D/g, '').length;
// Migration names (YYYYMMDDHHMMSS) and epoch milliseconds are long runs of digits too.
const TIMESTAMP = /^20\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?:[01]\d|2[0-3])[0-5]\d[0-5]\d$|^1\d{12}$/;
const isCardShaped = (text) => digitCount(text) >= 13 && !TIMESTAMP.test(text);
const CARD_EXEMPT = [pathMatcher('yarn.lock'), pathMatcher('db/migrations/*/snapshot.json')];

function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  return starts;
}

function locate(starts, index) {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (starts[mid] <= index) low = mid;
    else high = mid - 1;
  }
  return { line: low + 1, col: index - starts[low] + 1 };
}

function matchesOf(regex, text) {
  regex.lastIndex = 0;
  return [...text.matchAll(regex)];
}

/** Findings in a file's text. `path` is the published path, used for path-specific rules. */
export function scanText(path, text, context) {
  const content = text.normalize('NFC');
  const starts = lineStarts(content);
  const findings = [];
  const add = (rule, level, index, match, fix, detail) => {
    const { line, col } = locate(starts, index);
    const end = content.indexOf('\n', starts[line - 1]);
    findings.push({ path, line, col, rule, level, match, fix, detail, lineText: content.slice(starts[line - 1], end === -1 ? undefined : end) });
  };

  for (const entry of context.denylist) {
    for (const match of matchesOf(entry.regex, content)) add('denylist', 'block', match.index, match[0], FIX.denylist);
  }
  for (const [name, regex] of SECRET_SHAPES) {
    for (const match of matchesOf(regex, content)) add('secret', 'block', match.index, match[0], FIX.secret, name);
  }
  for (const match of matchesOf(ASSIGNMENT, content)) {
    const value = match[2];
    if (looksRandom(value)) add('secret', 'block', match.index + match[0].lastIndexOf(value), value, FIX.secret, 'a random value for a key, secret, token or password');
  }
  for (const match of matchesOf(EMAIL, content)) {
    if (!emailAllowed(match[0])) add('email', 'block', match.index, match[0], FIX.email);
  }
  for (const match of matchesOf(LOCAL_PATH, content)) add('machine', 'block', match.index, match[0], FIX.machine, 'a local path');
  for (const match of matchesOf(TAILNET, content)) {
    if (!tailnetAllowed(match[0])) add('machine', 'block', match.index, match[0], FIX.machine, 'a tailnet name');
  }
  for (const match of matchesOf(IPV4, content)) {
    if (!ipv4Allowed(match[0])) add('machine', 'block', match.index, match[0], FIX.machine, 'an IP address');
  }
  for (const regex of CALENDAR) {
    for (const match of matchesOf(regex, content)) add('calendar', 'block', match.index, match[0], FIX.calendar, 'a calendar event ID');
  }
  for (const match of matchesOf(PRIVATE_LINK, content)) {
    add('private-link', 'block', match.index + match[0].length - match[1].length, match[1], FIX['private-link'], 'a link into the private folder');
  }
  if (!CARD_EXEMPT.some((matches) => matches(path))) {
    for (const match of matchesOf(CARD, content)) {
      if (isCardShaped(match[0])) add('card', 'block', match.index, match[0], FIX.card);
    }
  }
  for (const rule of context.config.warn) {
    if (!rule.paths.some((matches) => matches(path)) || rule.skip.some((matches) => matches(path))) continue;
    for (const match of matchesOf(rule.regex, content)) add(rule.rule, 'warn', match.index, match[0], rule.fix);
  }
  return findings;
}

/** Findings about a path itself: what kind of file it is, its size, and its name. */
export function scanPath(path, size, context, { strict = false } = {}) {
  const findings = [];
  const add = (rule, match, fix, detail) => findings.push({ path, line: 0, col: 0, rule, level: 'block', match, fix, detail, lineText: path });
  if (strict && context.config.exclude.some((matches) => matches(path))) add('path', path, 'remove it: excluded paths are never published', 'an excluded path');
  else if (strict && !isPublished(path, context.config)) add('path', path, `remove it, or add it to "include" in ${CONFIG_PATH}`, 'not on the include list');
  for (const [regex, what, except] of FORBIDDEN_FILES) {
    if (regex.test(path) && !(except && except.test(path))) add('path', path, 'never published', what);
  }
  if (size > MAX_BYTES) add('size', `${(size / MAX_BYTES).toFixed(1)} MB`, 'files over 1 MB are not published', 'a large file');
  const name = path.normalize('NFC');
  for (const entry of context.denylist) {
    for (const match of matchesOf(entry.regex, name)) add('denylist', match[0], FIX.denylist, 'in the file name');
  }
  return findings;
}

const isBinary = (buffer) => buffer.subarray(0, 8000).includes(0);

/** Every finding for one file, with reviewed exceptions from "allow" removed. */
export function scanFile({ path, content, size }, context, options = {}) {
  const buffer = typeof content === 'string' ? Buffer.from(content) : content;
  const findings = scanPath(path, size ?? buffer.length, context, options);
  // A file over the size limit is refused already, and scanning it would only be slow.
  if (buffer.length <= MAX_BYTES && !isBinary(buffer)) findings.push(...scanText(path, buffer.toString('utf8'), context));
  return findings.filter((finding) => !isAllowed(finding, context.config.allow));
}

/** An "allow" entry clears a finding when its path matches and its text covers the match. */
export function isAllowed(finding, allow) {
  return allow.some((entry) => {
    if (!entry.matches(finding.path) || (entry.rule && entry.rule !== finding.rule)) return false;
    if (finding.line === 0) return finding.path.includes(entry.text) || finding.match.includes(entry.text);
    const start = finding.col - 1;
    const end = start + finding.match.length;
    for (let at = finding.lineText.indexOf(entry.text); at !== -1; at = finding.lineText.indexOf(entry.text, at + 1)) {
      if (at < end && at + entry.text.length > start) return true;
    }
    return false;
  });
}

/** A warning when "allow" has more entries than the previous config had: an exception to review. */
export function allowGrowth(previousJsonText, config) {
  let before = 0;
  if (previousJsonText) {
    try {
      before = (JSON.parse(previousJsonText).allow ?? []).length;
    } catch {
      before = 0;
    }
  }
  if (config.allowCount <= before) return [];
  return [{ path: CONFIG_PATH, line: 0, col: 0, rule: 'allow-grew', level: 'warn', match: `${before} → ${config.allowCount} entries`, fix: 'someone added an exception since the last release: review it', lineText: '' }];
}

/* ---- Reading files ----------------------------------------------------------------------------- */

function git(root, args, options = {}) {
  return execFileSync('git', args, { cwd: root, maxBuffer: 512 * 1024 * 1024, ...options });
}

/** Blob contents by object name, read in one `git cat-file --batch`. */
function readBlobs(root, objects) {
  if (!objects.length) return new Map();
  const output = git(root, ['cat-file', '--batch'], { input: `${objects.join('\n')}\n` });
  const blobs = new Map();
  let offset = 0;
  for (const object of objects) {
    const headerEnd = output.indexOf(10, offset);
    const [, type, size] = output.subarray(offset, headerEnd).toString('utf8').split(' ');
    if (type === undefined) throw new SetupError(`git could not read ${object}.`);
    const length = Number(size);
    blobs.set(object, output.subarray(headerEnd + 1, headerEnd + 1 + length));
    offset = headerEnd + 1 + length + 1;
  }
  return blobs;
}

/** Files at a commit: [{ path, object }]. Submodules are left out. */
function treeEntries(root, ref) {
  let output;
  try {
    output = git(root, ['ls-tree', '-r', '-z', '--full-tree', ref]).toString('utf8');
  } catch {
    throw new SetupError(`"${ref}" isn't a commit in this repository.`);
  }
  return output.split('\0').filter(Boolean).map((line) => {
    const tab = line.indexOf('\t');
    const [mode, type, object] = line.slice(0, tab).split(' ');
    return { mode, type, object, path: line.slice(tab + 1) };
  }).filter((entry) => entry.type === 'blob');
}

/** Staged files that a commit would add or change: [{ path, object }]. */
function stagedEntries(root) {
  const changed = git(root, ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMRT']).toString('utf8').split('\0').filter(Boolean);
  if (!changed.length) return [];
  const staged = git(root, ['ls-files', '--stage', '-z', '--', ...changed]).toString('utf8').split('\0').filter(Boolean);
  return staged.map((line) => {
    const tab = line.indexOf('\t');
    const [mode, object] = line.slice(0, tab).split(' ');
    return { mode, object, path: line.slice(tab + 1) };
  }).filter((entry) => entry.mode !== '160000');
}

function scanEntries(root, entries, context) {
  const published = entries.filter((entry) => isPublished(entry.path, context.config));
  const blobs = readBlobs(root, [...new Set(published.map((entry) => entry.object))]);
  const findings = published.flatMap((entry) => {
    const content = blobs.get(entry.object);
    return scanFile({ path: entry.path, content, size: content.length }, context);
  });
  return { findings, checked: published.length };
}

const SKIPPED_DIRS = new Set(['.git', 'node_modules']);

/** Every file under a folder, as forward-slash paths. Install output (.yarn) is left out. */
export function walk(dir, prefix = '') {
  const files = [];
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (SKIPPED_DIRS.has(entry.name) || (!prefix && entry.name === '.yarn')) continue;
    if (entry.isDirectory()) files.push(...walk(dir, path));
    else files.push(path);
  }
  return files;
}

function scanDir(dir, context) {
  if (!existsSync(dir) || !lstatSync(dir).isDirectory()) throw new SetupError(`${dir} isn't a folder.`);
  const files = walk(dir);
  const findings = files.flatMap((path) => {
    const full = join(dir, ...path.split('/'));
    const stat = lstatSync(full);
    const content = stat.isSymbolicLink() ? Buffer.from(readlinkSync(full)) : readFileSync(full);
    return scanFile({ path, content, size: stat.size }, context, { strict: true });
  });
  return { findings, checked: files.length };
}

/** The newest release tag reachable from a commit, or null. */
function previousRelease(root, ref) {
  try {
    return git(root, ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', ref], { stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8').trim() || null;
  } catch {
    return null;
  }
}

function configAt(root, ref) {
  try {
    return git(root, ['show', `${ref}:${CONFIG_PATH}`], { stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8');
  } catch {
    return null;
  }
}

/* ---- Output ------------------------------------------------------------------------------------ */

function shown(finding) {
  const text = finding.rule === 'secret' ? `${finding.match.slice(0, 4)}…` : finding.match.replace(/\s+/g, ' ');
  return text.length > 60 ? `${text.slice(0, 57)}…` : text;
}

export function formatFinding(finding) {
  const where = finding.line ? `${finding.path}:${finding.line}` : finding.path;
  const rule = finding.detail ? `${finding.rule} (${finding.detail})` : finding.rule;
  return `${where}  ${rule}  ${shown(finding)}  → ${finding.fix}`;
}

/** The report for a run, and its exit code. */
export function report(findings, checked, what) {
  const blocks = findings.filter((finding) => finding.level === 'block');
  const warnings = findings.filter((finding) => finding.level === 'warn');
  const lines = [];
  if (blocks.length) {
    lines.push(`✗ The guard refused ${blocks.length} ${blocks.length === 1 ? 'thing' : 'things'} in ${what}:`, ...blocks.map((finding) => `  ${formatFinding(finding)}`));
  }
  if (warnings.length) {
    lines.push(`! ${warnings.length} ${warnings.length === 1 ? 'warning' : 'warnings'} to review (they don't block):`, ...warnings.map((finding) => `  ${formatFinding(finding)}`));
  }
  if (blocks.length) lines.push(`Fix the content (${RULES_DOC}). Never skip the guard or add an "allow" entry without the owner's yes.`);
  else lines.push(`✓ The guard checked ${checked} ${checked === 1 ? 'file' : 'files'} in ${what}: nothing private found.`);
  return { code: blocks.length ? 1 : 0, text: lines.join('\n') };
}

/* ---- Modes ------------------------------------------------------------------------------------- */

export function checkStaged(root) {
  const context = loadContext(root);
  const { findings, checked } = scanEntries(root, stagedEntries(root), context);
  return report(findings, checked, 'the staged changes');
}

export function checkTree(root, ref = 'HEAD') {
  const context = contextAt(root, ref);
  const { findings, checked } = scanEntries(root, treeEntries(root, ref), context);
  const tag = previousRelease(root, ref);
  if (tag) findings.push(...allowGrowth(configAt(root, tag), context.config));
  return report(findings, checked, `the published files at ${ref}`);
}

/** A folder, strictly. The mirror passes the rules of the commit it built the folder from. */
export function checkDir(root, dir, context = loadContext(root)) {
  const { findings, checked } = scanDir(resolve(dir), context);
  return report(findings, checked, dir);
}

/** The checkout a file belongs to: the nearest folder with .git, if it uses the guard. */
function checkoutOf(file) {
  for (let dir = dirname(file); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) return existsSync(join(dir, CONFIG_PATH)) ? dir : null;
    if (dirname(dir) === dir) return null;
  }
}

/** Claude Code's PreToolUse input: the new text of a Write, Edit or MultiEdit. */
export function hookText(input) {
  const tool = input.tool_input ?? {};
  if (typeof tool.content === 'string') return tool.content;
  if (typeof tool.new_string === 'string') return tool.new_string;
  if (Array.isArray(tool.edits)) return tool.edits.map((edit) => edit.new_string ?? '').join('\n');
  if (typeof tool.new_source === 'string') return tool.new_source;
  return '';
}

export function checkHook(stdin) {
  let input;
  try {
    input = JSON.parse(stdin);
  } catch {
    throw new SetupError("The hook input isn't JSON.");
  }
  const target = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
  if (!target) return { code: 0, text: '' };
  const file = resolve(input.cwd ?? process.cwd(), target);
  const checkout = checkoutOf(file);
  if (!checkout) return { code: 0, text: '' };
  const path = relative(checkout, file).split(sep).join('/');
  const context = loadContext(checkout);
  if (!isPublished(path, context.config)) return { code: 0, text: '' };
  const text = hookText(input);
  const findings = scanFile({ path, content: text, size: Buffer.byteLength(text) }, context).filter((finding) => finding.level === 'block');
  if (!findings.length) return { code: 0, text: '' };
  const lines = findings.map((finding) => `  ${formatFinding(finding).replace(`${path}:${finding.line}`, `${path}, line ${finding.line} of the new text`)}`);
  return {
    code: 2,
    text: [`The guard refused this write to ${path}, a file that is published:`, ...lines, `Fix the content (${RULES_DOC}); don't work around the guard.`].join('\n'),
  };
}

/* ---- Self-test (canaries) ---------------------------------------------------------------------- */

/** Deterministic random-looking text, so canaries never contain a real token. */
function noise(length, seed = 7) {
  const chars = 'aZ3kQ9mW2xR7pL5vT1nB8cY4hJ6dF0sG';
  return Array.from({ length }, (_, i) => chars[(i * seed + 3) % chars.length]).join('');
}

/** One sample of every blocking shape, each built at runtime so this file never looks like a leak. */
export function canaryShapes() {
  const at = '@';
  return [
    ['secret', 'private key', `${['-----BEGIN', 'OPENSSH', 'PRIVATE', 'KEY-----'].join(' ')}\n${noise(64)}\n`],
    ['secret', 'GitHub token (ghp_)', `token: ${'gh' + 'p_'}${noise(36)}`],
    ['secret', 'GitHub token (gho_)', `token: ${'gh' + 'o_'}${noise(36, 11)}`],
    ['secret', 'GitHub token (github_pat_)', `token: ${'github' + '_pat_'}${noise(40)}`],
    ['secret', 'Anthropic key', `key: ${'sk-' + 'ant-'}${noise(40)}`],
    ['secret', 'API key (sk-)', `key: ${'sk' + '-'}${noise(40, 5)}`],
    ['secret', 'AWS key', `id: ${'AK' + 'IA'}${'Q7XK2M9WZ4RT8PLB'}`],
    ['secret', 'Tailscale key', `key: ${'ts' + 'key-'}auth-${noise(24)}`],
    ['secret', 'Slack token', `token: ${'xo' + 'xb-'}${noise(30)}`],
    ['secret', 'Google API key', `key: ${'AI' + 'za'}${noise(35)}`],
    ['secret', 'JWT', `jwt: ${'ey' + 'J'}${noise(20)}.${'ey' + 'J'}${noise(20, 5)}.${noise(30, 11)}`],
    ['secret', 'a random value for a password', `DATABASE_PASSWORD="${noise(32, 13)}"`],
    ['email', 'a real email address', `Write to someone${at}${'gmail'}.com about it.`],
    ['machine', 'a home-folder path', `Saved in ${'/' + 'home'}/someone/hop.db`],
    ['machine', 'a mounted-drive path', `Code in ${'/' + 'mnt'}/data/hop`],
    ['machine', 'a tailnet name', `Open https://hop.${'tail' + '1234'}.ts.net`],
    ['machine', 'an IP address', `Server at ${[100, 101, 102, 103].join('.')}.`],
    ['calendar', 'a calendar link', `https://calendar.google.com/calendar/event?action=VIEW&${'tm' + 'eid'}=${noise(40)}`],
    ['card', 'a card number', `Card ${['4111', '1111', '1111', '1111'].join(' ')}`],
    ['private-link', 'a link into the private folder', `See the [plan](${['docs', 'private', 'plan.md'].join('/')}).`],
  ];
}

const PATH_CANARIES = [
  ['storage/hop.db', 'a database file'],
  ['.env', 'an environment file'],
  ['deploy/hop.env', 'an environment file'],
  ['cookies.txt', 'a cookie file'],
  ['docs/private/notes.md', 'an excluded path'],
  ['secret-folder/notes.md', 'a path not on the include list'],
];

/** Samples of one denylist entry: as written, and in other cases unless it's case-sensitive. */
export function samplesOf(entry) {
  if (entry.isPattern) return entry.sample ? [entry.sample] : [];
  const samples = [entry.term];
  if (!entry.caseSensitive) samples.push(entry.term.toLowerCase(), entry.term.toUpperCase());
  return [...new Set(samples)];
}

/**
 * Plants every real denylist term, every secret shape and every forbidden path in a fake tree,
 * runs the guard on it, and fails if any of them gets through. It also checks that a file written
 * with the fiction set passes, so the canaries prove the gate isn't simply refusing everything.
 */
export function selfTest(root, { guardScript = fileURLToPath(import.meta.url) } = {}) {
  const context = loadContext(root);
  const dir = mkdtempSync(join(tmpdir(), 'hop-guard-canary-'));
  const canaries = [];
  const problems = [];
  try {
    context.denylist.forEach((entry, index) => {
      const samples = samplesOf(entry);
      if (!samples.length) problems.push(`${entry.at}: "${entry.label}" has no sample ("re:PATTERN => sample"), so no canary can prove it.`);
      samples.forEach((sample, k) => canaries.push({ path: `docs/canary-term-${index}-${k}.md`, text: `A canary line.\nIt names ${sample} in a sentence.\n`, rule: 'denylist', label: `${entry.at} "${entry.label}"` }));
    });
    canaryShapes().forEach(([rule, label, text], index) => canaries.push({ path: `apps/canary/shape-${index}.ts`, text: `// canary\n${text}\n`, rule, label }));
    PATH_CANARIES.forEach(([path, label]) => canaries.push({ path, text: 'canary\n', rule: 'path', label }));
    canaries.push({ path: 'apps/canary/large.txt', text: 'a'.repeat(MAX_BYTES + 1), rule: 'size', label: 'a file over 1 MB' });
    const clean = { path: 'docs/canary-clean.md', text: 'Acme shift, then the study group in Room 101 with Ayşe Örnek (user@example.com) at 127.0.0.1.\n' };

    for (const canary of [...canaries, clean]) {
      const file = join(dir, ...canary.path.split('/'));
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, canary.text);
    }

    for (const canary of canaries) {
      const findings = scanFile({ path: canary.path, content: canary.text, size: Buffer.byteLength(canary.text) }, context, { strict: true });
      if (!findings.some((finding) => finding.level === 'block' && finding.rule === canary.rule)) problems.push(`Got through: ${canary.label} (${canary.rule}).`);
    }
    const cleanFindings = scanFile({ path: clean.path, content: clean.text }, context, { strict: true }).filter((finding) => finding.level === 'block');
    if (cleanFindings.length) problems.push(`Refused fiction-set text that should pass: ${cleanFindings.map(formatFinding).join('; ')}`);

    // The same tree through the command line, as the mirror and the hooks run it.
    const run = spawnSync(process.execPath, [guardScript, 'dir', dir], { encoding: 'utf8', env: { ...process.env, HOP_GUARD_ROOT: root } });
    if (run.status !== 1) problems.push(`\`guard dir\` on the canary tree exited ${run.status}, not 1.`);
    for (const canary of canaries) {
      if (!run.stdout.includes(canary.path)) problems.push(`\`guard dir\` didn't report ${canary.path} (${canary.label}).`);
    }
    if (run.stdout.includes(clean.path)) problems.push(`\`guard dir\` reported ${clean.path}, which uses only the fiction set.`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const terms = context.denylist.length;
  if (problems.length) return { code: 1, text: [`✗ Self-test failed: the guard doesn't refuse everything it should.`, ...problems.map((problem) => `  ${problem}`)].join('\n') };
  return { code: 0, text: `✓ Self-test: all ${canaries.length} canaries were refused (${terms} denylist terms, ${canaryShapes().length} secret and detail shapes, ${PATH_CANARIES.length + 1} path rules), and fiction-set text passed.` };
}

/* ---- Command line ------------------------------------------------------------------------------ */

const USAGE = 'Usage: yarn guard <staged | tree [ref] | dir <path> | hook | self-test>';

export function main(argv, { root = process.env.HOP_GUARD_ROOT ?? fileURLToPath(new URL('..', import.meta.url)), stdin = () => readFileSync(0, 'utf8') } = {}) {
  const [mode, arg] = argv;
  try {
    if (mode === 'staged') return checkStaged(root);
    if (mode === 'tree') return checkTree(root, arg ?? 'HEAD');
    if (mode === 'dir') {
      if (!arg) throw new SetupError(USAGE);
      return checkDir(root, arg);
    }
    if (mode === 'hook') return checkHook(stdin());
    if (mode === 'self-test') return selfTest(root);
    return { code: 2, text: USAGE };
  } catch (error) {
    // A crash in the hook must refuse the write too: Claude Code lets a write through on any other code.
    if (!(error instanceof SetupError) && mode !== 'hook') throw error;
    return { code: 2, text: `The guard can't run: ${error.message}` };
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  const { code, text } = main(process.argv.slice(2));
  if (text) (mode === 'hook' || code === 2 ? console.error : console.log)(text);
  process.exit(code);
}

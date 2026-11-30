// Publishes Hop's public mirror: `yarn mirror build <ref> --out <dir>` or `yarn mirror publish [tag]`.
// Why there is a mirror: docs/ADR/0003-private-source-public-mirror.md. The steps around it:
// docs/DEVELOPMENT.md, "Privacy and the Public Mirror".
//
// The public tree for a release is built from its tag, with the include list committed in that tag,
// and checked by the guard. `publish` commits it in a local clone of the public repository after you
// confirm. It never pushes: you read the diff and push yourself.
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

import { checkDir, contextAt, isPublished, SetupError } from './guard.mjs';

export const PUBLIC_REPOSITORY = 'nhussein2026/hop';
export const PUBLIC_REMOTE = `https://github.com/${PUBLIC_REPOSITORY}.git`;
/** Public commits carry a GitHub noreply address: they link to the profile and show no inbox. */
export const PUBLIC_AUTHOR = { name: 'Nasser Hussein', email: '110671737+nhussein2026@users.noreply.github.com' };

const USAGE = 'Usage: yarn mirror build <ref> --out <dir>\n       yarn mirror publish [tag]';
const RELEASE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

/** A refusal: nothing was published, and the message says why. */
export class MirrorError extends Error {}

/* ---- Commands ---------------------------------------------------------------------------------- */

/** Runs a command. Tests pass their own runner to see every command the mirror runs. */
export function runCommand(command, args, { cwd, input, env, binary = false } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    input,
    env: env ? { ...process.env, ...env } : process.env,
    encoding: binary ? 'buffer' : 'utf8',
    maxBuffer: 1024 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function gitResult(run, cwd, args, options = {}) {
  const result = run('git', args, { cwd, ...options });
  if (result.status !== 0 && !options.allowFail) {
    throw new MirrorError(`git ${args.join(' ')} failed in ${cwd}:\n${String(result.stderr).trim()}`);
  }
  return result;
}

const gitText = (run, cwd, args, options) => String(gitResult(run, cwd, args, options).stdout).trim();
const succeeds = (run, cwd, args) => gitResult(run, cwd, args, { allowFail: true }).status === 0;

/* ---- Pure parts -------------------------------------------------------------------------------- */

function parseTag(tag) {
  const match = RELEASE_TAG.exec(tag);
  if (!match) throw new MirrorError(`${tag} isn't a release tag (vMAJOR.MINOR.PATCH).`);
  return match.slice(1).map(Number);
}

/** Negative when release tag `a` is older than `b`, zero when equal, positive when newer. */
export function compareVersions(a, b) {
  const [x, y] = [parseTag(a), parseTag(b)];
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

/** One release's changelog entries: what follows its "## [X.Y.Z]" heading, up to the next section. */
export function releaseEntries(changelog, version) {
  const heading = new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\][^\\n]*\\n`, 'm').exec(changelog);
  if (!heading) throw new MirrorError(`CHANGELOG.md has no "## [${version}]" section.`);
  const rest = changelog.slice(heading.index + heading[0].length);
  const end = rest.search(/^## \[|^\[[^\]\n]+\]: /m);
  const entries = (end === -1 ? rest : rest.slice(0, end)).trim();
  if (!entries) throw new MirrorError(`The "## [${version}]" section of CHANGELOG.md is empty.`);
  return entries;
}

const shellQuote = (text) => `'${text.replace(/'/g, `'\\''`)}'`;

/** The public clone's pre-push hook: the private guard checks every commit pushed from there. */
export function prePushHook(guardScript) {
  return `#!/bin/sh
# Installed by \`yarn mirror publish\`. The private repository's guard checks every commit pushed from
# this clone, so even a commit made here by hand can't publish a private term.
guard=${shellQuote(guardScript)}
status=0
while read -r local_ref local_sha remote_ref remote_sha; do
  case "$local_sha" in *[!0]*) ;; *) continue ;; esac
  tree=$(mktemp -d) || exit 1
  if git archive "$local_sha" | tar -x -C "$tree"; then
    node "$guard" dir "$tree" || status=1
  else
    status=1
  fi
  rm -rf "$tree"
done
exit $status
`;
}

/* ---- Build ------------------------------------------------------------------------------------- */

/** The newest release tag in a repository, or null. */
function newestTag(run, cwd) {
  return gitText(run, cwd, ['tag', '--list', 'v*', '--sort=-v:refname']).split('\n').find((tag) => RELEASE_TAG.test(tag)) ?? null;
}

/**
 * Writes the published files of a ref into an empty or missing folder, from the include list
 * committed in that ref. Returns the files and the guard's rules for that ref.
 */
export function buildTree(root, ref, out, { run = runCommand } = {}) {
  const context = contextAt(root, ref);
  if (existsSync(out) && readdirSync(out).length) {
    throw new MirrorError(`${out} isn't empty. Choose a new folder, so no old file ends up in the public tree.`);
  }
  const files = gitText(run, root, ['ls-tree', '-r', '-z', '--full-tree', ref])
    .split('\0')
    .filter(Boolean)
    .map((line) => ({ type: line.slice(0, line.indexOf('\t')).split(' ')[1], path: line.slice(line.indexOf('\t') + 1) }))
    .filter((entry) => entry.type === 'blob' && isPublished(entry.path, context.config))
    .map((entry) => entry.path);
  if (!files.length) throw new MirrorError(`Nothing in ${ref} is on the include list.`);

  mkdirSync(out, { recursive: true });
  const archive = gitResult(run, root, ['--literal-pathspecs', 'archive', '--format=tar', ref, '--', ...files], { binary: true });
  const extract = run('tar', ['-x', '-f', '-', '-C', out], { input: archive.stdout });
  if (extract.status !== 0) throw new MirrorError(`Couldn't unpack the public tree into ${out}:\n${String(extract.stderr).trim()}`);
  return { files, context };
}

function build(root, ref, out, { run, log }) {
  const folder = resolve(out);
  const { files, context } = buildTree(root, ref, folder, { run });
  const guard = checkDir(root, folder, context);
  log(guard.text);
  if (guard.code) throw new MirrorError(`The guard refused the public tree for ${ref}. It's in ${folder} for you to look at.`);
  log(`Built the public tree for ${ref} in ${folder}: ${files.length} files.`);
}

/* ---- Publish ----------------------------------------------------------------------------------- */

/** The hook lives in the clone's own .git/hooks, which the clone is told to use even if a global hooksPath is set. */
function installHook(run, clone, root) {
  const hooks = join(clone, '.git', 'hooks');
  const hook = join(hooks, 'pre-push');
  const text = prePushHook(join(root, 'scripts', 'guard.mjs'));
  if (!existsSync(hook) || readFileSync(hook, 'utf8') !== text) {
    mkdirSync(hooks, { recursive: true });
    writeFileSync(hook, text);
    chmodSync(hook, 0o755);
  }
  gitResult(run, clone, ['config', 'core.hooksPath', '.git/hooks']);
}

/** Puts the clone back as it was: its last commit, or nothing at all before the first one. */
function restore(run, clone) {
  if (succeeds(run, clone, ['rev-parse', '--verify', '--quiet', 'HEAD'])) {
    gitResult(run, clone, ['reset', '-q', '--hard', 'HEAD']);
  } else {
    gitResult(run, clone, ['rm', '-r', '-q', '--cached', '--ignore-unmatch', '.']);
  }
  gitResult(run, clone, ['clean', '-fdq']);
}

async function ask(question) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return /^y(es)?$/i.test((await prompt.question(question)).trim());
  } finally {
    prompt.close();
  }
}

export const defaultClone = (root) => (process.env.MIRROR_DIR ? resolve(process.env.MIRROR_DIR) : resolve(root, '..', 'hop-public'));

/**
 * Commits a release to the local clone of the public repository, after the guard and your yes.
 * Returns whether it was published. Refusals throw a MirrorError and leave the clone as it was.
 */
export async function publish({ root, clone = defaultClone(root), tag, confirm = ask, run = runCommand, log = console.log }) {
  if (gitText(run, root, ['status', '--porcelain'])) {
    throw new MirrorError('The private repository has uncommitted changes. Commit or remove them first, so the mirror is built from what is committed.');
  }
  const release = tag ?? newestTag(run, root);
  if (!release) throw new MirrorError('There is no release tag yet. Make one with yarn release.');
  parseTag(release);
  if (!succeeds(run, root, ['rev-parse', '--verify', '--quiet', `refs/tags/${release}`])) {
    throw new MirrorError(`The tag ${release} doesn't exist. Release it first with yarn release.`);
  }
  if (!succeeds(run, root, ['merge-base', '--is-ancestor', `refs/tags/${release}`, 'refs/heads/master'])) {
    throw new MirrorError(`${release} isn't on master. Only releases from master are published.`);
  }

  const fresh = !existsSync(clone);
  if (fresh) {
    mkdirSync(clone, { recursive: true });
    gitResult(run, clone, ['init', '-q', '-b', 'master']);
    gitResult(run, clone, ['remote', 'add', 'origin', PUBLIC_REMOTE]);
  } else if (!existsSync(join(clone, '.git'))) {
    throw new MirrorError(`${clone} exists but isn't a git repository. Move it aside, or set MIRROR_DIR to another folder.`);
  } else if (gitText(run, clone, ['status', '--porcelain'])) {
    throw new MirrorError(`The public clone at ${clone} has local changes. See them with: git -C ${clone} status`);
  }
  installHook(run, clone, root);
  const published = newestTag(run, clone);
  if (published && compareVersions(release, published) <= 0) {
    throw new MirrorError(`${release} isn't newer than the public mirror's newest release, ${published}.`);
  }

  const scratch = mkdtempSync(join(tmpdir(), 'hop-mirror-'));
  let guard;
  let entries;
  try {
    const tree = join(scratch, 'tree');
    const { context } = buildTree(root, release, tree, { run });
    guard = checkDir(root, tree, context);
    if (guard.code) {
      log(guard.text);
      throw new MirrorError(`The guard refused the public tree for ${release}, so nothing was published.`);
    }
    entries = releaseEntries(gitText(run, root, ['show', `${release}:CHANGELOG.md`]), release.slice(1));
    // Replace the clone's tracked files with the tree. Ignored files, such as node_modules, stay.
    gitResult(run, clone, ['rm', '-r', '-q', '--ignore-unmatch', '.']);
    cpSync(tree, clone, { recursive: true });
    gitResult(run, clone, ['add', '-A']);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }

  if (succeeds(run, clone, ['diff', '--cached', '--quiet'])) {
    restore(run, clone);
    throw new MirrorError(`The public mirror already holds exactly the tree of ${release}.`);
  }
  const message = `Release ${release}\n\n${entries}\n`;
  log(gitText(run, clone, ['status', '--short']));
  log(gitText(run, clone, ['diff', '--cached', '--stat']));
  log(guard.text);
  log(`\nCommit message:\n\n${message}`);

  if (!(await confirm(`Publish ${release} to the public mirror? [y/N] `))) {
    restore(run, clone);
    log('Nothing was published, and the public clone is as it was.');
    return false;
  }

  const env = {
    GIT_AUTHOR_NAME: PUBLIC_AUTHOR.name,
    GIT_AUTHOR_EMAIL: PUBLIC_AUTHOR.email,
    GIT_COMMITTER_NAME: PUBLIC_AUTHOR.name,
    GIT_COMMITTER_EMAIL: PUBLIC_AUTHOR.email,
  };
  // Unsigned on purpose: a signature would carry the signing key's identity into the public history.
  // --cleanup=whitespace keeps the changelog's "### Added" headings: by default git drops lines that
  // start with # from tag messages.
  gitResult(run, clone, ['-c', 'commit.gpgsign=false', 'commit', '-q', '--cleanup=whitespace', '-F', '-'], { input: message, env });
  gitResult(run, clone, ['-c', 'tag.gpgsign=false', 'tag', '-a', '--cleanup=whitespace', release, '-F', '-'], { input: `Hop ${release}\n\n${entries}\n`, env });

  log(`\nCommitted and tagged ${release} in ${clone}. Nothing has been pushed.`);
  log(`Read it, then push:  git -C ${clone} push ${fresh ? '-u ' : ''}origin master ${release}`);
  // gh reads a tag's notes only inside a local clone, so the command runs there, without --repo.
  log(`Then the release:    (cd ${clone} && gh release create ${release} --verify-tag --notes-from-tag --latest)`);
  return true;
}

/* ---- Command line ------------------------------------------------------------------------------ */

export async function main(argv, { root = fileURLToPath(new URL('..', import.meta.url)), run = runCommand, log = console.log, confirm = ask } = {}) {
  const [mode, ...rest] = argv;
  try {
    if (mode === 'build') {
      const at = rest.indexOf('--out');
      const out = at === -1 ? undefined : rest[at + 1];
      const ref = rest.find((_, index) => at === -1 || (index !== at && index !== at + 1));
      if (!ref || !out) return { code: 2, text: USAGE };
      build(root, ref, out, { run, log });
      return { code: 0, text: '' };
    }
    if (mode === 'publish') {
      if (rest.length > 1) return { code: 2, text: USAGE };
      await publish({ root, tag: rest[0], confirm, run, log });
      return { code: 0, text: '' };
    }
    return { code: 2, text: USAGE };
  } catch (error) {
    if (error instanceof MirrorError) return { code: 1, text: error.message };
    if (error instanceof SetupError) return { code: 2, text: error.message };
    throw error;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { code, text } = await main(process.argv.slice(2));
  if (text) (code ? console.error : console.log)(text);
  process.exitCode = code;
}

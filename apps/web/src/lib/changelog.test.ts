import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { isNewerVersion, parseChangelog, parseInline, versionToAnnounce } from './changelog.ts'
import type { ChangeItem } from './changelog.ts'

const SAMPLE = `# Changelog

Every release, newest first. See [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Added

- Something not released yet.

## [1.2.0] - 2026-10-23

### Added

- **Timed habits**: Morning reading can have its own time on each day.
- Repeating work for a job at Acme:
  - Each day is ticked **Done** or skipped on its own.
  - \`G\` then \`P\` jumps to Plan.

### Fixed

- A long line that
  wraps onto the next one.

## [1.1.0] - 2026-10-22

### Changed

- See [Development](docs/DEVELOPMENT.md#versions) for details.

[Unreleased]: https://example.com/compare/v1.2.0...HEAD
[1.2.0]: https://example.com/releases/tag/v1.2.0
`

const plain = (item: ChangeItem) => item.text.map((run) => run.text).join('')

test('parseChangelog lists releases newest first and never Unreleased', () => {
  const releases = parseChangelog(SAMPLE)
  assert.deepEqual(releases.map((r) => [r.version, r.date]), [['1.2.0', '2026-10-23'], ['1.1.0', '2026-10-22']])
  assert.deepEqual(releases[0].sections.map((s) => s.title), ['Added', 'Fixed'])
})

test('parseChangelog keeps nested bullets under their parent and joins wrapped lines', () => {
  const [release] = parseChangelog(SAMPLE)
  const [added, fixed] = release.sections
  assert.equal(added.items.length, 2)
  assert.equal(plain(added.items[1]), 'Repeating work for a job at Acme:')
  assert.deepEqual(added.items[1].children.map(plain), ['Each day is ticked Done or skipped on its own.', 'G then P jumps to Plan.'])
  assert.equal(plain(fixed.items[0]), 'A long line that wraps onto the next one.')
})

test('parseChangelog ignores the intro and the link definitions at the bottom', () => {
  const releases = parseChangelog(SAMPLE)
  const last = releases.at(-1)!
  assert.equal(last.sections.length, 1)
  assert.deepEqual(last.sections[0].items.map(plain), ['See Development for details.'])
})

test('parseInline keeps code and bold, and shows a link as its text', () => {
  assert.deepEqual(parseInline('**Timed habits**: run `yarn dev`, see [Notes](#/notes).'), [
    { text: 'Timed habits', strong: true },
    { text: ': run ' },
    { text: 'yarn dev', code: true },
    { text: ', see Notes.' },
  ])
  assert.deepEqual(parseInline('**`yarn mirror`** builds it'), [
    { text: 'yarn mirror', code: true, strong: true },
    { text: ' builds it' },
  ])
  assert.deepEqual(parseInline('**[Gym](https://example.com) days**'), [{ text: 'Gym days', strong: true }])
})

test('parseInline leaves markup inside code alone and shows unclosed markers as typed', () => {
  assert.deepEqual(parseInline('Type `**bold**` or `[a](b)`'), [
    { text: 'Type ' },
    { text: '**bold**', code: true },
    { text: ' or ' },
    { text: '[a](b)', code: true },
  ])
  assert.deepEqual(parseInline('2 * 3 is **six and [half'), [{ text: '2 * 3 is **six and [half' }])
  assert.deepEqual(parseInline('a ` b'), [{ text: 'a ` b' }])
})

test('the real CHANGELOG.md: every released version, newest first, and no Unreleased', () => {
  const markdown = readFileSync(new URL('../../../../CHANGELOG.md', import.meta.url), 'utf8')
  const released = [...markdown.matchAll(/^## \[(\d+\.\d+\.\d+)\]/gm)].map((match) => match[1])
  const releases = parseChangelog(markdown)
  assert.ok(released.length > 0)
  assert.deepEqual(releases.map((r) => r.version), released)
  for (let index = 1; index < releases.length; index++) assert.ok(isNewerVersion(releases[index - 1].version, releases[index].version))
  assert.ok(!releases.some((r) => /unreleased/i.test(r.version)))
  for (const release of releases) {
    assert.match(release.date ?? '', /^\d{4}-\d{2}-\d{2}$/, `${release.version} has a date`)
    assert.ok(release.sections.length > 0 && release.sections.every((s) => s.title && s.items.length > 0), `${release.version} has sections with lines`)
    // No Markdown left over: every bold, code span and link was understood.
    const lines = release.sections.flatMap((s) => s.items.flatMap((item) => [item, ...item.children]))
    for (const line of lines) {
      const text = line.text.filter((run) => !run.code).map((run) => run.text).join('')
      assert.ok(!/\*\*|`|\]\(/.test(text), `${release.version}: ${text}`)
    }
  }
})

test('isNewerVersion compares MAJOR.MINOR.PATCH as numbers', () => {
  assert.equal(isNewerVersion('1.10.0', '1.9.9'), true)
  assert.equal(isNewerVersion('2.0.0', '1.99.99'), true)
  assert.equal(isNewerVersion('1.6.1', '1.6.0'), true)
  assert.equal(isNewerVersion('1.6.0', '1.6.0'), false)
  assert.equal(isNewerVersion('1.5.5', '1.6.0'), false)
  assert.equal(isNewerVersion('dev', '1.6.0'), false)
  assert.equal(isNewerVersion('1.6.0', ''), false)
})

test('versionToAnnounce announces an update once, and nothing on a first run', () => {
  assert.equal(versionToAnnounce(null, '1.6.0'), null)
  assert.equal(versionToAnnounce('1.5.5', '1.6.0'), '1.6.0')
  assert.equal(versionToAnnounce('1.6.0', '1.6.0'), null)
  assert.equal(versionToAnnounce('1.6.1', '1.6.0'), null)
  assert.equal(versionToAnnounce('not a version', '1.6.0'), null)
})

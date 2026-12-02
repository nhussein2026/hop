// The changelog, as What's new shows it. CHANGELOG.md is bundled at build time (vite.config.ts),
// so this works offline. Only the Markdown the changelog uses is understood: release and section
// headings, bullets one level deep, inline code, bold and links.

/** A run of text. A link keeps only its text, since What's new isn't a place to leave Hop from. */
export type Inline = { text: string; code?: boolean; strong?: boolean }
export type ChangeItem = { text: Inline[]; children: ChangeItem[] }
export type ChangeSection = { title: string; items: ChangeItem[] }
export type Release = { version: string; date: string | null; sections: ChangeSection[] }

const RELEASE = /^## \[(\d+\.\d+\.\d+)\](?:\s+-\s+(\d{4}-\d{2}-\d{2}))?\s*$/
const LINK = /^\[([^\]]+)\]\([^)\s]*\)/

/** Every released version, newest first as the file lists them. `[Unreleased]` and anything before the first release are left out. */
export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = []
  let release: Release | undefined
  let section: ChangeSection | undefined
  // The bullet the next indented line belongs to.
  let item: ChangeItem | undefined
  let parent: ChangeItem | undefined

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trimEnd()
    if (line.startsWith('## ')) {
      const match = RELEASE.exec(line)
      release = match ? { version: match[1], date: match[2] ?? null, sections: [] } : undefined
      if (release) releases.push(release)
      section = item = parent = undefined
      continue
    }
    if (!release) continue
    if (line.startsWith('### ')) {
      section = { title: line.slice(4).trim(), items: [] }
      release.sections.push(section)
      item = parent = undefined
      continue
    }
    // Link definitions at the bottom of the file, such as "[1.5.5]: https://…".
    if (/^\[[^\]]+\]:\s/.test(line)) {
      item = parent = undefined
      continue
    }
    if (!line.trim()) {
      // A blank line ends a bullet's text; an indented bullet after it still belongs to `parent`.
      item = undefined
      continue
    }

    if (!section) {
      section = { title: '', items: [] }
      release.sections.push(section)
    }
    const bullet = /^(\s*)[-*]\s+(.*)$/.exec(line)
    if (bullet) {
      const next: ChangeItem = { text: parseInline(bullet[2]), children: [] }
      if (bullet[1].length > 0 && parent) parent.children.push(next)
      else {
        section.items.push(next)
        parent = next
      }
      item = next
    } else if (item) {
      // A bullet's text that wraps onto the next line.
      item.text = joinRuns([...item.text, { text: ' ' }, ...parseInline(line.trim())])
    } else {
      // A paragraph that isn't a bullet is shown like one.
      item = parent = { text: parseInline(line.trim()), children: [] }
      section.items.push(item)
    }
  }
  return releases
}

/** Inline code, bold and links. Anything else is text, so a stray `*` or `[` shows as it was typed. */
export function parseInline(text: string, strong = false): Inline[] {
  const runs: Inline[] = []
  let plain = ''
  const flush = () => {
    if (plain) runs.push(strong ? { text: plain, strong } : { text: plain })
    plain = ''
  }
  let i = 0
  while (i < text.length) {
    const rest = text.slice(i)
    if (rest.startsWith('`')) {
      const end = text.indexOf('`', i + 1)
      if (end > i + 1) {
        flush()
        runs.push(strong ? { text: text.slice(i + 1, end), code: true, strong } : { text: text.slice(i + 1, end), code: true })
        i = end + 1
        continue
      }
    }
    if (rest.startsWith('**') && !strong) {
      const end = closingBold(text, i + 2)
      if (end > i + 2) {
        flush()
        runs.push(...parseInline(text.slice(i + 2, end), true))
        i = end + 2
        continue
      }
    }
    const link = LINK.exec(rest)
    if (link) {
      flush()
      runs.push(...parseInline(link[1], strong))
      i += link[0].length
      continue
    }
    plain += text[i]
    i++
  }
  flush()
  return joinRuns(runs)
}

/** Where the bold that opened before `from` closes, skipping `**` inside inline code. */
function closingBold(text: string, from: number) {
  let i = from
  while (i < text.length) {
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1)
      if (end === -1) break
      i = end + 1
      continue
    }
    if (text.startsWith('**', i)) return i
    i++
  }
  return -1
}

/** Neighbouring runs with the same style become one. */
function joinRuns(runs: Inline[]): Inline[] {
  const joined: Inline[] = []
  for (const run of runs) {
    const last = joined.at(-1)
    if (last && !last.code && !run.code && Boolean(last.strong) === Boolean(run.strong)) last.text += run.text
    else joined.push({ ...run })
  }
  return joined
}

/** MAJOR.MINOR.PATCH as numbers, or undefined for anything else. */
function versionParts(version: string) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version.trim())
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : undefined
}

/** Whether `version` is a later release than `than`. Anything that isn't MAJOR.MINOR.PATCH is never later. */
export function isNewerVersion(version: string, than: string) {
  const a = versionParts(version)
  const b = versionParts(than)
  if (!a || !b) return false
  for (let index = 0; index < 3; index++) {
    if (a[index] !== b[index]) return a[index] > b[index]
  }
  return false
}

/**
 * The version to announce on Today, given the version this device announced last (null on its
 * first run) and the version it runs now. A first run announces nothing, and neither does going
 * back to an older version.
 */
export function versionToAnnounce(lastAnnounced: string | null, current: string) {
  return lastAnnounced !== null && isNewerVersion(current, lastAnnounced) ? current : null
}

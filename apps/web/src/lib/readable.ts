// Plain text, as written in a note or a task's description, turned into blocks to read:
// paragraphs with their line breaks, bullet and numbered lists, links and bold. Nothing else is
// Markdown here, and the result is data for React elements, never HTML.

/** A piece of a line: plain, bold, a link, or a bold link. */
export type Run = { text: string; bold?: boolean; href?: string }
export type Line = Run[]
export type Block =
  | { kind: 'paragraph'; lines: Line[] }
  | { kind: 'bullets'; items: Line[] }
  | { kind: 'numbered'; start: number; items: Line[] }

const BULLET = /^\s*[-*•]\s+(.*)$/
// Up to three digits, so a line starting with a year ("2026. A good year") stays a paragraph.
const NUMBERED = /^\s*(\d{1,3})\.\s+(.*)$/
const BOLD = /\*\*(?=\S)(.+?)(?<=\S)\*\*/g
const URL = /\bhttps?:\/\/[^\s<>"]+/g
const TRAILING = /[.,;:!?'"]$/

/** A URL at the end of a sentence leaves its full stop, and a closing bracket it didn't open, outside. */
function trimUrl(url: string) {
  let out = url
  for (;;) {
    const last = out.at(-1)!
    const unbalanced = (open: string, close: string) => last === close && out.split(open).length < out.split(close).length
    if (TRAILING.test(out) || unbalanced('(', ')') || unbalanced('[', ']')) out = out.slice(0, -1)
    else return out
  }
}

function links(text: string, bold: boolean): Run[] {
  const runs: Run[] = []
  let at = 0
  for (const match of text.matchAll(URL)) {
    const href = trimUrl(match[0])
    if (match.index > at) runs.push({ text: text.slice(at, match.index), ...(bold && { bold }) })
    runs.push({ text: href, href, ...(bold && { bold }) })
    at = match.index + href.length
  }
  if (at < text.length) runs.push({ text: text.slice(at), ...(bold && { bold }) })
  return runs
}

/** One line's runs: `**bold**` first, so a link inside bold stays bold. */
export function inline(text: string): Line {
  const runs: Run[] = []
  let at = 0
  for (const match of text.matchAll(BOLD)) {
    runs.push(...links(text.slice(at, match.index), false))
    runs.push(...links(match[1]!, true))
    at = match.index + match[0].length
  }
  runs.push(...links(text.slice(at), false))
  return runs
}

/**
 * Blank lines separate blocks. Lines starting with `-`, `*` or `•` are bullets, `1.` numbered
 * items; any other line belongs to a paragraph, which keeps its line breaks.
 */
export function readable(text: string): Block[] {
  const blocks: Block[] = []
  let current: Block | null = null
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) {
      current = null
      continue
    }
    const bullet = BULLET.exec(line)
    const numbered = bullet ? null : NUMBERED.exec(line)
    if (bullet) {
      if (current?.kind !== 'bullets') blocks.push((current = { kind: 'bullets', items: [] }))
      current.items.push(inline(bullet[1]!))
    } else if (numbered) {
      if (current?.kind !== 'numbered') blocks.push((current = { kind: 'numbered', start: Number(numbered[1]), items: [] }))
      current.items.push(inline(numbered[2]!))
    } else {
      if (current?.kind !== 'paragraph') blocks.push((current = { kind: 'paragraph', lines: [] }))
      current.lines.push(inline(line))
    }
  }
  return blocks
}

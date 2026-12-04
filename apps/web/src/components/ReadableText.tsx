// A note's body or a task's description, to read. Built from React elements, never innerHTML, and
// every paragraph, line and list item takes the direction of its own text (dir="auto"), so a
// right-to-left line lines up right next to an English one.
import { Fragment } from 'react'
import { readable } from '../lib/readable.ts'
import type { Line } from '../lib/readable.ts'

function Runs({ line }: { line: Line }) {
  return line.map((run, index) => {
    const text = run.href ? <a href={run.href} rel="noopener noreferrer" target="_blank">{run.text}</a> : run.text
    return run.bold ? <strong key={index}>{text}</strong> : <Fragment key={index}>{text}</Fragment>
  })
}

export function ReadableText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={`read-text${className ? ` ${className}` : ''}`}>
      {readable(text).map((block, index) => {
        if (block.kind === 'bullets') return <ul key={index}>{block.items.map((item, i) => <li dir="auto" key={i}><Runs line={item} /></li>)}</ul>
        if (block.kind === 'numbered') return <ol key={index} start={block.start}>{block.items.map((item, i) => <li dir="auto" key={i}><Runs line={item} /></li>)}</ol>
        return block.lines.length === 1
          ? <p dir="auto" key={index}><Runs line={block.lines[0]!} /></p>
          : <p dir="auto" key={index}>{block.lines.map((line, i) => <span className="read-line" dir="auto" key={i}><Runs line={line} /></span>)}</p>
      })}
    </div>
  )
}

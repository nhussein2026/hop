// The nightly off-site copy runs outside Hop, so Hop only knows what the backup script's status
// file says (GET /api/backups/offsite). These rules decide when that needs the user's attention.
import * as D from './dates.ts'
import type { AttentionItem } from './rules.ts'
import type { OffsiteBackupStatus } from './types.ts'

/** No successful copy for this long is a problem… */
export const OFFSITE_STALE_HOURS = 48
/** …once Hop has run this long. A server that was off catches up on a missed run within minutes of starting. */
export const OFFSITE_GRACE_HOURS = 2

/** What to check on the server, in the deployment guide. */
export const OFFSITE_HELP_URL = 'https://github.com/nhussein2026/hop/blob/master/docs/DEPLOYMENT.md#when-the-off-site-backup-fails'

const HOUR_MS = 36e5

type OffsiteWarning =
  | { kind: 'failed'; finishedAt: string; error: string | null; lastSuccessAt: string | null }
  | { kind: 'stale'; days: number; lastSuccessAt: string }

/** The last run failed, or nothing has succeeded for 48 hours while Hop has run for at least 2. Null when all is well or unknown. */
export function offsiteWarning(status: OffsiteBackupStatus, now = Date.now()): OffsiteWarning | null {
  if (!status.configured || status.ok === null) return null
  if (!status.ok) return { kind: 'failed', finishedAt: status.finishedAt, error: status.error, lastSuccessAt: status.lastSuccessAt }
  if (now - Date.parse(status.serverUpSince) < OFFSITE_GRACE_HOURS * HOUR_MS) return null
  const lastSuccessAt = status.lastSuccessAt ?? status.finishedAt
  const age = now - Date.parse(lastSuccessAt)
  return age > OFFSITE_STALE_HOURS * HOUR_MS ? { kind: 'stale', days: Math.floor(age / (24 * HOUR_MS)), lastSuccessAt } : null
}

/** When a run finished, inside a sentence: "at <time> today", "at <time> yesterday", or "on Thu 26 Nov at <time>". */
export function ranAt(iso: string, today = D.today()) {
  const day = D.ymdOf(iso)
  const time = D.timeOf(iso)
  const days = D.diffDays(today, day)
  return days === 0 ? `at ${time} today` : days === 1 ? `at ${time} yesterday` : `on ${D.withDay(day)} at ${time}`
}

const lastGood = (lastSuccessAt: string | null, today: string) => lastSuccessAt ? `The last good copy was made ${ranAt(lastSuccessAt, today)}.` : 'No off-site copy has been made yet.'
const sentence = (error: string | null) => error ? `${error.replace(/[\s.]+$/, '')}.` : 'The backup didn’t say why.'

/** The warning for Today's Needs attention and the notifications, or null. */
export function offsiteAttention(status: OffsiteBackupStatus, today: string, now = Date.now()): AttentionItem | null {
  const warning = offsiteWarning(status, now)
  if (!warning) return null
  const item = { level: 'important', icon: 'database', href: '#/settings/data' } as const
  return warning.kind === 'failed'
    ? { ...item, title: `The off-site backup failed ${ranAt(warning.finishedAt, today)}`, detail: `${sentence(warning.error)} ${lastGood(warning.lastSuccessAt, today)}` }
    : { ...item, title: `No off-site backup for ${warning.days} days`, detail: `${lastGood(warning.lastSuccessAt, today)} Check the backup service on the server.` }
}

/** The line under Backups in Settings, or null when there's no off-site copy to report on. */
export function offsiteLine(status: OffsiteBackupStatus, today: string, now = Date.now()): { tone: 'success' | 'warning' | 'danger'; title: string; detail: string | null } | null {
  if (!status.configured) return null
  if (status.ok === null) return { tone: 'warning', title: status.problem, detail: null }
  if (!status.ok) return { tone: 'danger', title: `Off-site copy failed ${ranAt(status.finishedAt, today)}${status.error ? `: ${status.error}` : ''}`, detail: lastGood(status.lastSuccessAt, today) }
  const warning = offsiteWarning(status, now)
  return {
    tone: warning ? 'warning' : 'success',
    title: `Off-site copy: last ${ranAt(status.lastSuccessAt ?? status.finishedAt, today)}`,
    detail: warning?.kind === 'stale' ? `No off-site backup for ${warning.days} days.` : null,
  }
}

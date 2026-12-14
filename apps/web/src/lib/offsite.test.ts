import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimezone } from './dates.ts'
import { notificationsFor } from './notifications.ts'
import { OFFSITE_HELP_URL, offsiteAttention, offsiteLine, offsiteWarning, ranAt } from './offsite.ts'
import { attention } from './rules.ts'
import type { HopData, OffsiteBackupStatus } from './types.ts'

setTimezone('UTC')

const HOUR = 36e5
const now = Date.parse('2026-12-04T09:00:00Z')
const today = '2026-12-04'
const hoursAgo = (hours: number, from = now) => new Date(from - hours * HOUR).toISOString()

type Run = Extract<OffsiteBackupStatus, { ok: boolean }>

/** A successful last run, `age` hours ago, on a Hop that started `up` hours ago. */
function succeeded(age: number, up: number): Run {
  return { configured: true, serverUpSince: hoursAgo(up), ok: true, finishedAt: hoursAgo(age), lastSuccessAt: hoursAgo(age), error: null }
}

const failed: Run = {
  configured: true, serverUpSince: hoursAgo(0.1), ok: false, finishedAt: '2026-12-04T03:40:02Z', lastSuccessAt: '2026-12-03T03:41:10Z',
  error: 'unable to create lock in backend: repository is already locked',
}

test('a recent success needs no warning', () => {
  assert.equal(offsiteWarning(succeeded(5, 3), now), null)
  assert.equal(offsiteWarning(succeeded(47, 3), now), null)
})

test('no success for 48 hours warns only once Hop has run for 2 hours', () => {
  assert.deepEqual(offsiteWarning(succeeded(49, 3), now), { kind: 'stale', days: 2, lastSuccessAt: hoursAgo(49) })
  // Just started: the timer catches up on the missed run within minutes.
  assert.equal(offsiteWarning(succeeded(49, 10 / 60), now), null)
  assert.equal(offsiteWarning(succeeded(80, 1.9), now), null)
  assert.equal(offsiteAttention(succeeded(75, 2), today, now)!.title, 'No off-site backup for 3 days')
})

test('a failed run warns at once, whatever the uptime', () => {
  assert.equal(offsiteWarning(failed, now)?.kind, 'failed')
  const item = offsiteAttention(failed, today, now)!
  assert.equal(item.level, 'important')
  assert.equal(item.href, '#/settings/data')
  assert.equal(item.title, 'The off-site backup failed at 03:40 today')
  assert.equal(item.detail, 'unable to create lock in backend: repository is already locked. The last good copy was made at 03:41 yesterday.')

  const first = { ...failed, lastSuccessAt: null, error: null }
  assert.equal(offsiteAttention(first, today, now)!.detail, 'The backup didn’t say why. No off-site copy has been made yet.')
})

test('nothing warns when the off-site copy is off or its status is unknown', () => {
  assert.equal(offsiteAttention({ configured: false }, today, now), null)
  assert.equal(offsiteAttention({ configured: true, serverUpSince: hoursAgo(100), ok: null, problem: 'No off-site run recorded yet' }, today, now), null)
  assert.equal(offsiteAttention({ configured: true, serverUpSince: hoursAgo(100), ok: null, problem: 'Can’t read the status file' }, today, now), null)
})

test('ranAt says today, yesterday, or the day', () => {
  assert.equal(ranAt('2026-12-04T03:41:10Z', today), 'at 03:41 today')
  assert.equal(ranAt('2026-12-03T23:59:00Z', today), 'at 23:59 yesterday')
  assert.equal(ranAt('2026-11-26T03:41:10Z', today), 'on Thu 26 Nov at 03:41')
  setTimezone('Europe/Istanbul')
  try {
    // 22:30 UTC is 01:30 the next day in UTC+3.
    assert.equal(ranAt('2026-12-03T22:30:00Z', today), 'at 01:30 today')
  } finally {
    setTimezone('UTC')
  }
})

test('the Settings line: the last copy, a failure with its error, or what is unknown', () => {
  assert.deepEqual(offsiteLine({ ...succeeded(5, 3), finishedAt: '2026-12-04T03:41:10Z', lastSuccessAt: '2026-12-04T03:41:10Z' }, today, now), { tone: 'success', title: 'Off-site copy: last at 03:41 today', detail: null })
  assert.deepEqual(offsiteLine(succeeded(49, 3), today, now), { tone: 'warning', title: 'Off-site copy: last on Wed 2 Dec at 08:00', detail: 'No off-site backup for 2 days.' })
  assert.deepEqual(offsiteLine(failed, today, now), {
    tone: 'danger',
    title: 'Off-site copy failed at 03:40 today: unable to create lock in backend: repository is already locked',
    detail: 'The last good copy was made at 03:41 yesterday.',
  })
  assert.deepEqual(offsiteLine({ configured: true, serverUpSince: hoursAgo(1), ok: null, problem: 'No off-site run recorded yet' }, today, now), { tone: 'warning', title: 'No off-site run recorded yet', detail: null })
  assert.equal(offsiteLine({ configured: false }, today, now), null)
  assert.match(OFFSITE_HELP_URL, /\/docs\/DEPLOYMENT\.md#when-the-off-site-backup-fails$/)
})

function data(offsite: OffsiteBackupStatus, important = true): HopData {
  return {
    settings: { notify: { critical: true, important, optional: true }, weekStart: 1, readNotifications: [] } as unknown as HopData['settings'],
    goals: [], tasks: [], taskCompletions: [], habits: [], completions: [], events: [], opportunities: [], projects: [], skills: [],
    evidence: [], weeklyReviews: [], monthlyReviews: [], milestones: [], contacts: [], interactions: [], resumes: [], reflections: [],
    terms: [], courses: [], keyDates: [], pins: [], uniLinks: [], resources: [], ideas: [], finds: [], books: [],
    practiceActivities: [], practiceSessions: [], practiceTests: [], languageChecks: [], practiceTotals: { minutes: { listening: 0, reading: 0, writing: 0, speaking: 0, words: 0 }, days: 0 }, accounts: [],
    wallets: [], moneyEntries: [], moneyRates: [], incomeSources: [], bills: [], spendCategories: [], pots: [], potMoves: [], offsite,
  }
}

test('the warning reaches Needs attention, and the notifications when important ones are on', () => {
  const titles = (items: { title: string }[]) => items.map((item) => item.title).filter((title) => title.includes('off-site'))
  const failing = { ...failed, finishedAt: new Date().toISOString() }

  assert.deepEqual(titles(attention(data(failing), today, now)), [`The off-site backup failed ${ranAt(failing.finishedAt, today)}`])
  assert.deepEqual(titles(attention(data(succeeded(49, 3)), today, now)), ['No off-site backup for 2 days'])
  assert.deepEqual(titles(attention(data(succeeded(5, 3)), today, now)), [])
  assert.deepEqual(titles(attention(data({ configured: false }), today, now)), [])

  assert.equal(titles(notificationsFor(data(failing))).length, 1)
  assert.equal(titles(notificationsFor(data(failing, false))).length, 0)
})

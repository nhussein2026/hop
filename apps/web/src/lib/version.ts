import { versionToAnnounce } from './changelog.ts'

declare const __HOP_VERSION__: string
declare const __HOP_CHANGELOG__: string

/** The version this copy of the web app was built from; vite.config.ts fills it in. */
export const APP_VERSION = __HOP_VERSION__

/** CHANGELOG.md as it was when this copy was built, so What's new works offline; vite.config.ts fills it in. */
export const CHANGELOG = __HOP_CHANGELOG__

/** The last version this device announced on Today. Each device announces an update once. */
const ANNOUNCED_KEY = 'hop.whatsNew.announced'
let announcing: string | null | undefined

/**
 * The version Today announces after an update, or null. It's decided once per page load and
 * remembered right away, so it shows until dismissed now and not after the next reload. A first
 * run announces nothing, and neither does a device that can't read and write its storage.
 */
export function updateToAnnounce(): string | null {
  if (announcing !== undefined) return announcing
  announcing = null
  try {
    const last = localStorage.getItem(ANNOUNCED_KEY)
    if (last !== APP_VERSION) localStorage.setItem(ANNOUNCED_KEY, APP_VERSION)
    announcing = versionToAnnounce(last, APP_VERSION)
  } catch {
    // No storage: nothing to compare with, and nothing would stop the line coming back.
  }
  return announcing
}

/** The update line was dismissed or opened; it stays away until the next update. */
export function dismissUpdate() {
  announcing = null
}

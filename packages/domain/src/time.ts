/**
 * Every time of day Hop uses as a default or a boundary, in one place. These are general defaults
 * that suit anyone; a person's own routine is data in their Hop, never a constant here. The guard's
 * time-of-day warning skips this file, so a new default goes here, not inline.
 */

/** Midnight at the start of a day. A time input shows the end of a block that runs to midnight as this too. */
export const MIDNIGHT = '00:00';

/** The end of a block that runs to midnight. */
export const END_OF_DAY = '24:00';

/** A hand-in with no time of its own is due at the end of its day, so that time isn't shown. */
export const DUE_BY_DEFAULT = '23:59';

/** A new weekly time, until it's changed. */
export const NEW_SLOT = { start: '09:00', end: '10:00' } as const;

/** A new one-off event starts in the afternoon. */
export const NEW_EVENT_START = '14:00';

/** A repeating event made from one with no times of its own gets an evening hour. */
export const NEW_EVENING = { start: '19:00', end: '20:00' } as const;

/** The Timetable starts no later than this hour, earlier if something does. */
export const TIMETABLE_FROM_HOUR = 6;

import { z } from 'zod';

import {
  ACCOUNT_STATUSES,
  ASSESSMENT_TYPES,
  EVIDENCE_KINDS,
  BILLING_CYCLES,
  CURRENCIES,
  MONEY_ENTRY_KINDS,
  POT_KINDS,
  POT_PRIORITIES,
  POT_STATUSES,
  RATE_CURRENCIES,
  WALLET_KINDS,
  BOOK_FORMATS,
  BOOK_STATUSES,
  CEFR_LEVELS,
  CHECK_AREAS,
  CHECK_JUDGES,
  CONTACT_KINDS,
  COURSE_STATUSES,
  FIND_KINDS,
  FIND_STATUSES,
  IDEA_KINDS,
  IDEA_STAGES,
  KEY_DATE_KINDS,
  LANGUAGES,
  LETTER_GRADES,
  PIN_KINDS,
  RESOURCE_KINDS,
  EVENT_TYPES,
  GOAL_AREAS,
  GOAL_PRIORITIES,
  GOAL_STATUSES,
  HABIT_FREQUENCIES,
  HABIT_UNITS,
  INTERACTION_TYPES,
  MONTHLY_REVIEW_STATUSES,
  OPPORTUNITY_ACTIVITY_TYPES,
  OPPORTUNITY_PRIORITIES,
  OPPORTUNITY_STAGES,
  OPPORTUNITY_TYPES,
  PRACTICE_AREAS,
  PRACTICE_SLOTS,
  PRACTICE_TIERS,
  PROJECT_STATUSES,
  SKILL_FOCUSES,
  SKILL_LEVELS,
  SKILL_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  WEEKLY_REVIEW_STATUSES,
  WORK_MODES,
} from '@hop/domain';

// Row shapes exactly as the backup export writes them (one object per database row).
// They check structure, allowed values, and the uniqueness the database itself enforces, but not
// newer API rules, so backups made by earlier versions of Hop can still be restored.
// Version 2 added tables and columns; version 1 backups fill them with defaults (`.default`).

export const BACKUP_SNAPSHOT_VERSION = 2;

const id = z.string().min(1);
const text = z.string();
const optionalText = z.string().nullable();
const optionalInteger = z.number().int().nullable();
const flag = z.boolean();
const ids = z.array(z.string());
const timestamps = { createdAt: text, updatedAt: text };

const goalRow = z.object({
  id, name: text, why: optionalText, areaId: optionalText, area: z.enum(GOAL_AREAS).nullable().default(null), status: z.enum(GOAL_STATUSES), priority: z.enum(GOAL_PRIORITIES),
  startDate: optionalText, targetDate: optionalText, successCriteria: optionalText, progress: z.number().int(),
  completedAt: optionalText, archivedAt: optionalText, ...timestamps,
}).strict();

const timeSlotRow = z.object({ day: z.number().int().min(0).max(6), start: text, end: text, from: optionalText.optional(), until: optionalText.optional() }).strict();

const taskRow = z.object({
  id, title: text, description: optionalText, status: z.enum(TASK_STATUSES), priority: z.enum(TASK_PRIORITIES),
  areaId: optionalText, goalId: optionalText, projectId: optionalText, opportunityId: optionalText,
  courseId: optionalText.default(null), assessmentId: optionalText.default(null),
  scheduledDate: optionalText, dueDate: optionalText, estimatedMinutes: optionalInteger, repeat: z.array(timeSlotRow).nullable().default(null), completedAt: optionalText, ...timestamps,
}).strict();
const taskCompletionRow = z.object({ id, taskId: id, date: text, skipped: flag, completedAt: text }).strict();

const habitRow = z.object({
  id, name: text, frequency: z.enum(HABIT_FREQUENCIES), targetPerWeek: z.number().int(), goalId: optionalText,
  days: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4, 5, 6]), minutes: z.number().int().default(30),
  unit: z.enum(HABIT_UNITS).default('minutes'), target: optionalInteger.default(null), minimum: optionalInteger.default(null), slots: z.array(timeSlotRow).default([]),
  skippable: flag.default(false), active: z.boolean(), ...timestamps,
}).strict().transform((row) => ({ ...row, target: row.target ?? row.minutes })); // Before amounts, a habit's target was its minutes.

const habitCompletionRow = z.object({
  id, habitId: id, date: text, amount: optionalInteger.default(null), skipped: flag.default(false), reason: optionalText.default(null), completedAt: text,
}).strict();

const eventRow = z.object({
  id, title: text, description: optionalText, type: z.enum(EVENT_TYPES), date: text, startTime: optionalText, endTime: optionalText,
  goalId: optionalText, projectId: optionalText, opportunityId: optionalText, repeat: z.array(timeSlotRow).nullable().default(null), skips: z.array(text).default([]), ...timestamps,
}).strict();

const opportunityRow = z.object({
  id, title: text, organization: optionalText, url: optionalText, type: z.enum(OPPORTUNITY_TYPES), stage: z.enum(OPPORTUNITY_STAGES),
  priority: z.enum(OPPORTUNITY_PRIORITIES), location: optionalText, remote: z.boolean(), workMode: z.enum(WORK_MODES).nullable().default(null), source: optionalText,
  openDate: optionalText, deadline: optionalText, appliedDate: optionalText, decisionDate: optionalText,
  nextEventDate: optionalText, nextEventLabel: optionalText, nextEventTime: optionalText.default(null),
  reachedStage: z.enum(OPPORTUNITY_STAGES).nullable().default(null), compensation: optionalText, technologyTags: z.array(text), contactIds: ids.default([]),
  resumeId: optionalText, coverLetterId: optionalText, notes: optionalText, closedAt: optionalText, ...timestamps,
}).strict();

// Projects store their lists as JSON text in the database, and the export keeps that form.
const jsonList = text.refine((value) => {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && parsed.every((item) => typeof item === 'string');
  } catch {
    return false;
  }
}, 'Must be a JSON list of strings');

const projectRow = z.object({
  id, name: text, problem: optionalText, blurb: optionalText, status: z.enum(PROJECT_STATUSES), startDate: optionalText, endDate: optionalText,
  stack: jsonList, repositoryUrl: optionalText, demoUrl: optionalText, learned: optionalText, challenges: optionalText,
  architectureNotes: optionalText, goalIds: jsonList, skillIds: jsonList, ...timestamps,
}).strict();

// Skills from before proof levels have no type, focus, listing or bar, and always have a level.
const skillRow = z.object({
  id, name: text, category: optionalText, type: z.enum(SKILL_TYPES).default('tool'), focus: z.enum(SKILL_FOCUSES).default('keep'), listed: flag.default(false),
  bar: optionalText.default(null), level: z.enum(SKILL_LEVELS).nullable().default(null), confidence: optionalInteger, lastPracticedAt: optionalText,
  yearsExperience: z.number().nullable(), notes: optionalText, ...timestamps,
}).strict();

const evidenceRow = z.object({
  id, title: text, description: optionalText, kind: z.enum(EVIDENCE_KINDS).nullable().default(null), by: optionalText.default(null), result: optionalText.default(null),
  skillId: optionalText, skillIds: ids.default([]), projectId: optionalText, opportunityId: optionalText,
  goalId: optionalText, courseId: optionalText.default(null), url: optionalText, date: optionalText, ...timestamps,
}).strict();

const weeklyReviewRow = z.object({
  id, weekStart: text, wins: text, progress: text, career: text, learning: text, projects: text, problems: text, nextWeek: text,
  energy: optionalInteger, focus: optionalInteger, change: text.default(''), topThree: z.array(text).default([]),
  // Version 1 reviews were saved in one step, so they count as completed.
  status: z.enum(WEEKLY_REVIEW_STATUSES).default('completed'), facts: z.record(z.string(), z.unknown()).nullable().default(null),
  completedAt: optionalText.default(null), ...timestamps,
}).strict();
const goalCriterionRow = z.object({ id, goalId: id, text, note: optionalText, done: flag, position: z.number().int(), ...timestamps }).strict();
const goalProgressRow = z.object({ id, goalId: id, date: text, progress: z.number().int() }).strict();
const milestoneRow = z.object({ id, goalId: optionalText, title: text, date: text, done: flag, ...timestamps }).strict();
const opportunityPrepRow = z.object({ id, opportunityId: id, text, done: flag, position: z.number().int(), ...timestamps }).strict();
const opportunityActivityRow = z.object({ id, opportunityId: id, type: z.enum(OPPORTUNITY_ACTIVITY_TYPES), text, at: text, createdAt: text }).strict();
const contactRow = z.object({
  id, name: text, role: optionalText, organization: optionalText, kind: z.enum(CONTACT_KINDS), email: optionalText, linkedin: optionalText, notes: optionalText,
  interests: z.array(text).default([]), playbook: z.object({ exams: text, values: text, office: text, email: text, tips: z.array(text) }).strict().nullable().default(null), ...timestamps,
}).strict();
const interactionRow = z.object({ id, contactId: id, opportunityId: optionalText, type: z.enum(INTERACTION_TYPES), date: text, summary: text, createdAt: text }).strict();
const resumeRow = z.object({ id, name: text, version: z.number().int(), focus: optionalText, archived: flag, ...timestamps }).strict();
/** The document itself is stored as base64, so the backup stays a single JSON file. */
const resumeFileRow = z.object({ resumeId: id, name: text, type: text, size: z.number().int(), data: z.string().base64(), createdAt: text }).strict();
const reflectionRow = z.object({
  id, date: text, accomplished: text, learned: text, badly: text, tomorrow: text, energy: optionalInteger, focus: optionalInteger, ...timestamps,
}).strict();
const monthlyReviewRow = z.object({
  id, monthStart: text, highlights: text, keep: text, stop: text, change: text, focus: z.array(text),
  status: z.enum(MONTHLY_REVIEW_STATUSES), facts: z.record(z.string(), z.unknown()).nullable(), completedAt: optionalText, ...timestamps,
}).strict();
const optionalNumber = z.number().nullable();
const termRow = z.object({ id, name: text, start: text, end: text, ...timestamps }).strict();
const courseRow = z.object({
  id, code: text, name: text, provider: text.default('İTÜ'), termId: optionalText, startDate: optionalText.default(null), endDate: optionalText.default(null),
  status: z.enum(COURSE_STATUSES), crn: optionalText, instructorId: optionalText,
  credits: optionalNumber, ects: optionalNumber, ninovaUrl: optionalText,
  schedule: z.array(z.object({ day: z.number().int().min(0).max(6), start: text, end: text, room: text }).strict()),
  vf: z.object({ rule: text, minInTerm: optionalNumber, maxAbsences: optionalInteger }).strict().nullable(),
  absences: z.number().int(), target: optionalInteger, grade: z.enum(LETTER_GRADES).nullable(), why: optionalText, ...timestamps,
}).strict();
const assessmentRow = z.object({
  id, courseId: id, title: text, type: z.enum(ASSESSMENT_TYPES), weight: z.number().int(), due: optionalText, time: optionalText,
  score: optionalNumber, submitted: flag, position: z.number().int(), ...timestamps,
}).strict();
const keyDateRow = z.object({ id, title: text, date: text, kind: z.enum(KEY_DATE_KINDS), note: optionalText, ...timestamps }).strict();
const pinRow = z.object({ id, kind: z.enum(PIN_KINDS), title: text, body: text, ...timestamps }).strict();
const uniLinkRow = z.object({ id, title: text, url: text, ...timestamps }).strict();
const resourceRow = z.object({
  id, kind: z.enum(RESOURCE_KINDS), title: text, url: optionalText, courseId: optionalText, topics: z.array(text), body: text, source: optionalText,
  pinned: flag.default(false), ...timestamps,
}).strict();
const resourceFileRow = z.object({ resourceId: id, name: text, type: text, size: z.number().int(), data: z.string().base64(), createdAt: text }).strict();
const ideaRow = z.object({
  id, title: text, kind: z.enum(IDEA_KINDS), stage: z.enum(IDEA_STAGES), question: text, why: text, nextStep: text,
  resourceIds: ids, advisorIds: ids, courseIds: ids, findIds: ids, projectId: optionalText, ...timestamps,
}).strict();
const findRow = z.object({
  id, kind: z.enum(FIND_KINDS), title: text, url: optionalText, source: text, why: text, topics: z.array(text), status: z.enum(FIND_STATUSES),
  language: z.enum(LANGUAGES).nullable().default(null),
  eventDate: optionalText, taskId: optionalText, resourceId: optionalText, ideaId: optionalText, opportunityId: optionalText, eventId: optionalText,
  bookId: optionalText.default(null), ...timestamps,
}).strict();
const bookRow = z.object({
  id, title: text, author: optionalText, pages: optionalInteger, language: z.enum(LANGUAGES).nullable(), format: z.enum(BOOK_FORMATS), status: z.enum(BOOK_STATUSES),
  why: text, suggestedById: optionalText, suggestedBy: optionalText, topics: z.array(text), skillIds: ids, goalId: optionalText, habitId: optionalText,
  startedOn: optionalText, finishedOn: optionalText, rating: optionalInteger, takeaways: z.array(text), ...timestamps,
}).strict();
const bookLoanRow = z.object({
  id, bookId: id, library: text, borrowedOn: text, dueOn: text, renewedOn: z.array(text), maxRenewals: optionalInteger, returnedOn: optionalText, ...timestamps,
}).strict();
const readingEntryRow = z.object({ id, bookId: id, date: text, page: z.number().int(), createdAt: text }).strict();
const practiceActivityRow = z.object({
  id, area: z.enum(PRACTICE_AREAS), tier: z.enum(PRACTICE_TIERS).default('standard'), title: text, detail: text, minutes: z.number().int(), slot: z.enum(PRACTICE_SLOTS),
  days: z.array(z.number().int().min(0).max(6)), position: z.number().int(), active: flag, ...timestamps,
}).strict();
const practiceSessionRow = z.object({ id, date: text, area: z.enum(PRACTICE_AREAS), minutes: z.number().int(), activityId: optionalText, note: text, createdAt: text }).strict();
const accountRow = z.object({
  id, name: text, url: optionalText, login: optionalText, purpose: text, status: z.enum(ACCOUNT_STATUSES), cost: z.number().nullable(),
  currency: z.enum(CURRENCIES), cycle: z.enum(BILLING_CYCLES), renewsOn: optionalText, payment: optionalText, secretIn: optionalText, notes: text,
  walletId: optionalText.default(null), autoLoggedOn: optionalText.default(null), ...timestamps,
}).strict();
const walletRow = z.object({ id, name: text, kind: z.enum(WALLET_KINDS), currency: z.enum(CURRENCIES), openingBalance: z.number(), openedOn: text, archived: flag, position: z.number().int(), ...timestamps }).strict();
const moneyEntryRow = z.object({
  id, date: text, kind: z.enum(MONEY_ENTRY_KINDS), amount: z.number(), currency: z.enum(CURRENCIES), walletId: id, categoryId: optionalText, billId: optionalText,
  accountId: optionalText, potId: optionalText, incomeId: optionalText, toWalletId: optionalText, toAmount: z.number().nullable(), note: text, auto: flag.default(false), ...timestamps,
}).strict();
const moneyRateRow = z.object({ id, month: text, currency: z.enum(RATE_CURRENCIES), rate: z.number(), ...timestamps }).strict();
const incomeSourceRow = z.object({ id, name: text, amount: z.number(), currency: z.enum(CURRENCIES), payDay: optionalInteger, walletId: optionalText, active: flag, ...timestamps }).strict();
const billRow = z.object({ id, name: text, amount: z.number(), currency: z.enum(CURRENCIES), dueDay: z.number().int(), categoryId: optionalText, walletId: optionalText, active: flag, notes: text, ...timestamps }).strict();
const spendCategoryRow = z.object({ id, name: text, monthlyBudget: z.number().nullable(), position: z.number().int(), archived: flag, ...timestamps }).strict();
const potRow = z.object({
  id, name: text, kind: z.enum(POT_KINDS), target: z.number().nullable(), currency: z.enum(CURRENCIES), monthly: z.number().nullable(), priority: z.enum(POT_PRIORITIES),
  why: text, url: optionalText, waitUntil: optionalText, status: z.enum(POT_STATUSES), closedOn: optionalText, position: z.number().int(), ...timestamps,
}).strict();
const potMoveRow = z.object({ id, potId: id, date: text, amount: z.number(), note: text, createdAt: text }).strict();
const sectionPoints = z.record(z.string(), z.number());
const practiceTestRow = z.object({ id, date: text, title: text, scores: sectionPoints, max: sectionPoints, note: text, ...timestamps }).strict();
const languageCheckRow = z.object({
  id, date: text, area: z.enum(CHECK_AREAS), task: text, metrics: z.record(z.string(), z.unknown()), level: z.enum(CEFR_LEVELS).nullable(),
  judgedBy: z.enum(CHECK_JUDGES).nullable(), link: text, note: text, ...timestamps,
}).strict();
const settingsRow = z.object({ id: z.number().int(), data: z.record(z.string(), z.unknown()), updatedAt: text }).strict();

function uniqueBy<T>(rows: T[], key: (row: T) => string) {
  return new Set(rows.map(key)).size === rows.length;
}

const rows = <T extends z.ZodType<{ id: string | number }>>(row: T) => z.array(row).refine((items) => uniqueBy(items, (item) => String(item.id)), 'Contains duplicate IDs');

export const backupSnapshotSchema = z.object({
  version: z.union([z.literal(1), z.literal(BACKUP_SNAPSHOT_VERSION)], { message: `Only version 1 and ${BACKUP_SNAPSHOT_VERSION} backups can be restored` }),
  exportedAt: z.string().datetime({ message: 'exportedAt must be an ISO timestamp' }),
  goals: rows(goalRow),
  tasks: rows(taskRow),
  habits: rows(habitRow),
  habitCompletions: rows(habitCompletionRow).refine(
    (items) => uniqueBy(items, (item) => `${item.habitId}|${item.date}`),
    'Contains more than one completion for the same habit and date',
  ),
  taskCompletions: rows(taskCompletionRow).refine(
    (items) => uniqueBy(items, (item) => `${item.taskId}|${item.date}`),
    'Contains more than one occurrence for the same task and date',
  ).default([]),
  events: rows(eventRow),
  opportunities: rows(opportunityRow),
  projects: rows(projectRow),
  skills: rows(skillRow),
  evidence: rows(evidenceRow),
  // Earlier versions allowed several reviews per week, so duplicates are accepted here.
  weeklyReviews: rows(weeklyReviewRow),
  goalCriteria: rows(goalCriterionRow).default([]),
  goalProgress: rows(goalProgressRow).refine(
    (items) => uniqueBy(items, (item) => `${item.goalId}|${item.date}`),
    'Contains more than one progress entry for the same goal and date',
  ).default([]),
  milestones: rows(milestoneRow).default([]),
  opportunityPrep: rows(opportunityPrepRow).default([]),
  opportunityActivities: rows(opportunityActivityRow).default([]),
  contacts: rows(contactRow).default([]),
  interactions: rows(interactionRow).default([]),
  resumes: rows(resumeRow).default([]),
  resumeFiles: z.array(resumeFileRow).refine((items) => uniqueBy(items, (item) => item.resumeId), 'Contains more than one file for the same resume').default([]),
  reflections: rows(reflectionRow).refine((items) => uniqueBy(items, (item) => item.date), 'Contains more than one reflection for the same date').default([]),
  terms: rows(termRow).default([]),
  courses: rows(courseRow).default([]),
  assessments: rows(assessmentRow).default([]),
  keyDates: rows(keyDateRow).default([]),
  pins: rows(pinRow).default([]),
  uniLinks: rows(uniLinkRow).default([]),
  resources: rows(resourceRow).default([]),
  resourceFiles: z.array(resourceFileRow).refine((items) => uniqueBy(items, (item) => item.resourceId), 'Contains more than one file for the same library item').default([]),
  ideas: rows(ideaRow).default([]),
  finds: rows(findRow).default([]),
  books: rows(bookRow).default([]),
  bookLoans: rows(bookLoanRow).default([]),
  practiceActivities: rows(practiceActivityRow).default([]),
  practiceSessions: rows(practiceSessionRow).refine(
    (items) => uniqueBy(items.filter((item) => item.activityId), (item) => `${item.activityId}|${item.date}`),
    'Contains more than one session for the same activity and date',
  ).default([]),
  practiceTests: rows(practiceTestRow).default([]),
  languageChecks: rows(languageCheckRow).default([]),
  accounts: rows(accountRow).default([]),
  wallets: rows(walletRow).default([]),
  moneyEntries: rows(moneyEntryRow).default([]),
  moneyRates: rows(moneyRateRow).refine((items) => uniqueBy(items, (item) => `${item.month}|${item.currency}`), 'Contains more than one rate for the same month and currency').default([]),
  incomeSources: rows(incomeSourceRow).default([]),
  bills: rows(billRow).default([]),
  spendCategories: rows(spendCategoryRow).default([]),
  pots: rows(potRow).default([]),
  potMoves: rows(potMoveRow).default([]),
  readingLog: rows(readingEntryRow).refine((items) => uniqueBy(items, (item) => `${item.bookId}|${item.date}`), 'Contains more than one reading entry for the same book and date').default([]),
  monthlyReviews: rows(monthlyReviewRow).refine((items) => uniqueBy(items, (item) => item.monthStart), 'Contains more than one review for the same month').default([]),
  settings: rows(settingsRow).default([]),
}).strict();

export type BackupSnapshot = z.infer<typeof backupSnapshotSchema>;
export const BACKUP_TABLES = [
  'goals', 'tasks', 'taskCompletions', 'habits', 'habitCompletions', 'events', 'opportunities', 'projects', 'skills', 'evidence', 'weeklyReviews',
  'goalCriteria', 'goalProgress', 'milestones', 'opportunityPrep', 'opportunityActivities', 'contacts', 'interactions', 'resumes',
  'resumeFiles', 'reflections', 'monthlyReviews', 'terms', 'courses', 'assessments', 'keyDates', 'pins', 'uniLinks',
  'resources', 'resourceFiles', 'ideas', 'finds', 'books', 'bookLoans', 'readingLog',
  'practiceActivities', 'practiceSessions', 'practiceTests', 'languageChecks', 'accounts',
  'wallets', 'moneyEntries', 'moneyRates', 'incomeSources', 'bills', 'spendCategories', 'pots', 'potMoves', 'settings',
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

export const restoreRequestSchema = z.object({
  snapshot: z.unknown(),
  confirmed: z.literal(true, { message: 'Restoring replaces all current data and must be confirmed' }),
}).strict();

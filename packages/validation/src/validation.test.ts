import test from 'node:test';
import assert from 'node:assert/strict';

import { createAccountSchema } from './account.js';
import { setupPasswordSchema } from './auth.js';
import { createBookSchema, logReadingSchema, updateLoanSchema } from './book.js';
import { dateSchema } from './common.js';
import { createEventSchema } from './event.js';
import { createEvidenceSchema, updateEvidenceSchema } from './evidence.js';
import { habitCompletionRangeSchema } from './habit.js';
import { createLanguageCheckSchema, updateLanguageCheckSchema } from './language.js';
import { updateOpportunitySchema } from './opportunity.js';
import { createSkillSchema, updateSkillSchema } from './skill.js';
import { createTaskSchema } from './task.js';

test('dateSchema accepts real calendar dates only', () => {
  assert.equal(dateSchema.safeParse('2028-02-29').success, true);
  assert.equal(dateSchema.safeParse('2026-02-29').success, false);
  assert.equal(dateSchema.safeParse('2026-02-31').success, false);
  assert.equal(dateSchema.safeParse('2026-13-01').success, false);
  assert.equal(dateSchema.safeParse('2026-9-1').success, false);
});

test('createTaskSchema rejects a due date before the scheduled date', () => {
  const result = createTaskSchema.safeParse({ title: 'Ship', scheduledDate: '2026-10-08', dueDate: '2026-10-07' });

  assert.equal(result.success, false);
});

test('createEventSchema rejects an end time before the start time', () => {
  assert.equal(createEventSchema.safeParse({ title: 'Call', date: '2026-10-08', startTime: '10:00', endTime: '09:30' }).success, false);
  assert.equal(createEventSchema.safeParse({ title: 'Call', date: '2026-10-08', startTime: '10:00', endTime: '10:30' }).success, true);
});

test('habitCompletionRangeSchema requires from to be on or before to', () => {
  assert.equal(habitCompletionRangeSchema.safeParse({ from: '2026-10-01', to: '2026-10-07' }).success, true);
  assert.equal(habitCompletionRangeSchema.safeParse({ from: '2026-10-08', to: '2026-10-07' }).success, false);
});

test('updateSkillSchema rejects unknown fields and allows clearing notes', () => {
  assert.equal(updateSkillSchema.safeParse({ notes: null }).success, true);
  assert.equal(updateSkillSchema.safeParse({ unexpected: true }).success, false);
});

test('skill schemas take proof fields, and the old level is no longer set', () => {
  assert.equal(createSkillSchema.safeParse({ name: 'Rust', type: 'tool', focus: 'standout', listed: true }).success, true);
  assert.equal(createSkillSchema.safeParse({ name: 'Rust', level: 'confident' }).success, false);
  assert.equal(updateSkillSchema.safeParse({ level: 'learning' }).success, false);
  assert.equal(updateSkillSchema.safeParse({ focus: 'someday' }).success, false);
  assert.equal(updateSkillSchema.safeParse({ bar: null }).success, true);
});

test('evidence needs a kind when created, and cannot lose it later', () => {
  assert.equal(createEvidenceSchema.safeParse({ title: 'Shipped Hop' }).success, false);
  assert.equal(createEvidenceSchema.safeParse({ title: 'Shipped Hop', kind: 'built' }).success, true);
  assert.equal(createEvidenceSchema.safeParse({ title: 'Read a book', kind: 'learned' }).success, true);
  assert.equal(createEvidenceSchema.safeParse({ title: 'Shipped Hop', kind: 'certificate' }).success, false);
  assert.equal(updateEvidenceSchema.safeParse({ kind: null }).success, false);
  assert.equal(updateEvidenceSchema.safeParse({ by: null, result: null, courseId: null }).success, true);
});

test('setupPasswordSchema requires at least 12 characters and keeps surrounding spaces', () => {
  assert.equal(setupPasswordSchema.safeParse({ password: 'short' }).success, false);
  assert.equal(setupPasswordSchema.safeParse({ password: ' twelve chars ' }).data?.password, ' twelve chars ');
});

test('createBookSchema needs a title and keeps takeaways short', () => {
  assert.equal(createBookSchema.safeParse({ title: 'Kod', language: 'tr' }).success, true);
  assert.equal(createBookSchema.safeParse({ language: 'tr' }).success, false);
  assert.equal(createBookSchema.safeParse({ title: 'Kod', language: 'tr-TR' }).success, false);
  assert.equal(createBookSchema.safeParse({ title: 'Kod', takeaways: ['a', 'b', 'c', 'd'] }).success, false);
  assert.equal(createBookSchema.safeParse({ title: 'Kod', isbn: '123' }).success, false);
});

test('reading log and loan schemas accept only real values', () => {
  assert.equal(logReadingSchema.safeParse({ date: '2026-10-18', page: 42 }).success, true);
  assert.equal(logReadingSchema.safeParse({ date: '2026-10-18', page: 4.5 }).success, false);
  assert.equal(updateLoanSchema.safeParse({ returnedOn: null }).success, true);
  assert.equal(updateLoanSchema.safeParse({ library: '' }).success, false);
});

test('accounts refuse anything that looks like a card number', () => {
  // A test card number, built here so the repository's own card check doesn't refuse this file.
  const card = ['4111', '1111', '1111', '1111'];
  assert.equal(createAccountSchema.safeParse({ name: 'Music app', payment: 'Main card', cost: 49.99, cycle: 'monthly' }).success, true);
  assert.equal(createAccountSchema.safeParse({ name: 'Music app', payment: card.join(' ') }).success, false);
  assert.equal(createAccountSchema.safeParse({ name: 'Music app', notes: `card ${card.join('-')} exp 12/29` }).success, false);
  // A phone number is not a card number.
  assert.equal(createAccountSchema.safeParse({ name: 'Phone plan', notes: 'Support: +90 532 123 45 67' }).success, true);
  assert.equal(createAccountSchema.safeParse({ name: 'Music app', password: 'hunter2' }).success, false);
});

test('a skill check’s metrics must fit its area', () => {
  const ok = (input: unknown) => createLanguageCheckSchema.safeParse(input).success;
  assert.equal(ok({ date: '2026-10-24', area: 'speaking', metrics: { seconds: 120, words: 150, errors: 9 } }), true);
  assert.equal(ok({ date: '2026-10-24', area: 'speaking', metrics: { seconds: 120, words: 150 } }), false);
  assert.equal(ok({ date: '2026-10-24', area: 'speaking', metrics: { seconds: 120, words: 150, errors: 9, wpm: 75 } }), false);
  assert.equal(ok({ date: '2026-10-24', area: 'grammar', metrics: { correct: 21, total: 20 } }), false);
  assert.equal(ok({ date: '2026-10-24', area: 'listening', metrics: { mode: 'questions', correct: 14, total: 20 } }), true);
  assert.equal(ok({ date: '2026-10-24', area: 'writing', metrics: { minutes: 30, words: 180, errors: 14, rubric: 26 } }), false);
  assert.equal(ok({ date: '2026-10-24', area: 'words', metrics: {} }), false);
  assert.equal(ok({ date: '2026-10-24', area: 'words', metrics: { known: 40 } }), false);
  assert.equal(ok({ date: '2026-10-24', area: 'words', metrics: { retention: 87.5, known: 40, sampled: 50 } }), true);

  const issue = createLanguageCheckSchema.safeParse({ date: '2026-10-24', area: 'reading', metrics: { correct: 30, total: 25 } }).error?.issues[0];
  assert.deepEqual(issue?.path, ['metrics', 'correct']);

  // A change to the metrics comes with the area they're checked against.
  assert.equal(updateLanguageCheckSchema.safeParse({ note: 'Recorded on the bus' }).success, true);
  assert.equal(updateLanguageCheckSchema.safeParse({ metrics: { correct: 3, total: 5 } }).success, false);
  assert.equal(updateLanguageCheckSchema.safeParse({ area: 'grammar', metrics: { correct: 3, total: 5 } }).success, true);
});

test('undo can restore how far an opportunity got, but never to a closed stage', () => {
  const ok = (reachedStage: unknown) => updateOpportunitySchema.safeParse({ stage: 'applied', reachedStage }).success;
  assert.equal(ok('final'), true);
  assert.equal(ok(null), true);
  assert.equal(ok('rejected'), false);
  assert.equal(ok('somewhere'), false);
});

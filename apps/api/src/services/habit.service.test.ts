import test from 'node:test';
import assert from 'node:assert/strict';

import { createHabitSchema, habitCompletionSchema, updateHabitSchema } from '@hop/validation';

import { InvalidInputError } from '../errors.js';
import { bookService } from './book.service.js';
import { habitService } from './habit.service.js';

test('habitService.create assigns frequency defaults', () => {
  const habit = habitService.create({ name: 'Study AI for 45 minutes' });

  assert.equal(habit.frequency, 'daily');
  assert.equal(habit.targetPerWeek, 7);
  assert.equal(habit.active, true);
});

test('habitService.complete prevents duplicate completion for a local date', () => {
  const habit = habitService.create({ name: 'Review goals' });
  const first = habitService.complete(habit.id, '2026-09-17');
  const second = habitService.complete(habit.id, '2026-09-17');

  assert.ok(first);
  assert.equal(second?.id, first.id);
  assert.equal(habitService.getCompletions('2026-09-17').filter((item) => item.habitId === habit.id).length, 1);
});

test('habitService.complete ignores habits that do not exist', () => {
  assert.equal(habitService.complete('missing-habit', '2026-09-17'), undefined);
});

test('habitService.getCompletions returns completions within an inclusive date range', () => {
  const habit = habitService.create({ name: 'Walk' });
  habitService.complete(habit.id, '2026-09-10');
  habitService.complete(habit.id, '2026-09-14');
  habitService.complete(habit.id, '2026-09-20');

  const dates = habitService.getCompletions('2026-09-10', '2026-09-14').filter((item) => item.habitId === habit.id).map((item) => item.date).sort();

  assert.deepEqual(dates, ['2026-09-10', '2026-09-14']);
});

test('a habit is counted in a unit, with a target and an optional minimum', () => {
  const reading = habitService.create({ name: 'Read a novel', unit: 'pages', target: 10, minimum: 2, minutes: 20 });
  assert.deepEqual([reading.unit, reading.target, reading.minimum, reading.minutes], ['pages', 10, 2, 20]);

  // Counted in minutes, the target and the minutes are one number.
  const study = habitService.create({ name: 'Fundamentals', minutes: 30 });
  assert.deepEqual([study.unit, study.target, study.minutes, study.minimum], ['minutes', 30, 30, null]);
  assert.deepEqual([habitService.update(study.id, { target: 45 })?.minutes, habitService.update(study.id, { minutes: 20 })?.target], [45, 20]);

  assert.equal(createHabitSchema.safeParse({ name: 'x', unit: 'pages', target: 5, minimum: 6 }).success, false);
  assert.throws(() => habitService.update(reading.id, { target: 1 }), InvalidInputError);
});

test('logging an amount records it, and logging the same day again replaces it', () => {
  const habit = habitService.create({ name: 'Read', unit: 'pages', target: 10, minimum: 2 });

  assert.equal(habitService.complete(habit.id, '2026-10-20', 5)?.amount, 5);
  assert.equal(habitService.complete(habit.id, '2026-10-20', 12)?.amount, 12);
  assert.equal(habitService.complete(habit.id, '2026-10-21')?.amount, null);
  assert.equal(habitService.getCompletions('2026-10-20', '2026-10-21').filter((item) => item.habitId === habit.id).length, 2);
  assert.equal(habitCompletionSchema.safeParse({ date: '2026-10-20', amount: 0 }).success, false);
});

test('a habit counted in pages takes the pages read from its book', () => {
  const habit = habitService.create({ name: 'Read 10 pages', unit: 'pages', target: 10, minimum: 2 });
  const book = bookService.create({ title: 'A long novel', habitId: habit.id });
  bookService.log(book.id, { date: '2026-10-19', page: 30 });

  const first = bookService.log(book.id, { date: '2026-10-20', page: 35 })!;
  assert.deepEqual([first.completion?.amount, first.tick?.amount], [5, 5]);

  // Reading on later the same day updates the amount; there is no new tick to undo.
  const later = bookService.log(book.id, { date: '2026-10-20', page: 42 })!;
  assert.deepEqual([later.completion, later.tick?.amount], [null, 12]);
});

test('a timed habit happens on the days of its times', () => {
  const habit = habitService.create({
    name: 'Volunteering',
    days: [1, 2, 3, 4, 5],
    slots: [{ day: 1, start: '18:00', end: '19:00' }, { day: 6, start: '10:00', end: '12:00' }, { day: 1, start: '20:00', end: '20:30' }],
  });
  assert.deepEqual([habit.days, habit.targetPerWeek, habit.slots.length], [[1, 6], 2, 3]);

  // Days sent alongside times give way to the times; removing the times brings days back.
  assert.deepEqual(habitService.update(habit.id, { days: [0] })?.days, [1, 6]);
  assert.deepEqual(habitService.update(habit.id, { slots: [], days: [2, 4] })?.days, [2, 4]);
  assert.deepEqual(habitService.create({ name: 'Untimed' }).slots, []);
});

test('a habit can be skipped only when it is marked "Can be skipped", and only on a day it happens', () => {
  const walk = habitService.create({ name: 'Evening walk', days: [1, 2, 3, 4, 5] });
  assert.equal(walk.skippable, false);
  assert.throws(() => habitService.skip(walk.id, '2026-11-02'), InvalidInputError);

  const gym = habitService.create({ name: 'Gym', days: [1, 3, 5], skippable: true });
  // 2026-11-03 is a Tuesday: Gym doesn't happen then.
  assert.throws(() => habitService.skip(gym.id, '2026-11-03'), InvalidInputError);

  const skipped = habitService.skip(gym.id, '2026-11-02', 'Closed');
  assert.deepEqual([skipped?.skipped, skipped?.reason, skipped?.amount], [true, 'Closed', null]);
  assert.equal(habitService.skip('missing-habit', '2026-11-02'), undefined);
});

test('a timed habit is skipped on the days of its times', () => {
  const course = habitService.create({ name: 'Weekend course', slots: [{ day: 6, start: '10:00', end: '12:00', until: '2026-11-30' }], skippable: true });
  assert.equal(habitService.skip(course.id, '2026-11-07')?.skipped, true);
  // After its last date it no longer happens.
  assert.throws(() => habitService.skip(course.id, '2026-12-05'), InvalidInputError);
});

test('ticking or logging a skipped day replaces the skip, and undo removes it', () => {
  const gym = habitService.create({ name: 'Gym', days: [1, 3, 5], skippable: true });
  habitService.skip(gym.id, '2026-11-02', 'Closed');

  const done = habitService.complete(gym.id, '2026-11-02');
  assert.deepEqual([done?.skipped, done?.reason, done?.amount], [false, null, null]);

  habitService.skip(gym.id, '2026-11-02');
  assert.equal(habitService.complete(gym.id, '2026-11-02', 20)?.amount, 20);
  assert.equal(habitService.getCompletions('2026-11-02').filter((c) => c.habitId === gym.id).length, 1);

  habitService.skip(gym.id, '2026-11-02');
  assert.equal(habitService.uncomplete(gym.id, '2026-11-02'), true);
  assert.equal(habitService.getCompletions('2026-11-02').filter((c) => c.habitId === gym.id).length, 0);
});

test('"Can be skipped" is set on create and changed on update', () => {
  const habit = habitService.create({ name: 'Volunteering', skippable: true });
  assert.equal(habit.skippable, true);
  assert.equal(habitService.update(habit.id, { skippable: false })?.skippable, false);
  assert.equal(updateHabitSchema.safeParse({ skippable: 'yes' }).success, false);
});

test('a skip has no amount, and only a skip has a reason', () => {
  assert.equal(habitCompletionSchema.safeParse({ date: '2026-11-02', skipped: true, reason: 'Ill' }).success, true);
  assert.equal(habitCompletionSchema.safeParse({ date: '2026-11-02', skipped: true, amount: 10 }).success, false);
  assert.equal(habitCompletionSchema.safeParse({ date: '2026-11-02', reason: 'Ill' }).success, false);
  assert.equal(habitCompletionSchema.safeParse({ date: '2026-11-02', skipped: true, reason: 'x'.repeat(101) }).success, false);
});

test('reading on a skipped day ticks the reading habit after all', () => {
  const habit = habitService.create({ name: 'Morning reading', unit: 'pages', target: 10, days: [0, 1, 2, 3, 4, 5, 6], skippable: true });
  const book = bookService.create({ title: 'A short novel', habitId: habit.id });
  habitService.skip(habit.id, '2026-11-02', 'Travelling');

  const logged = bookService.log(book.id, { date: '2026-11-02', page: 12 })!;
  assert.deepEqual([logged.tick?.skipped, logged.tick?.amount, logged.completion?.id], [false, 12, logged.tick?.id]);
});

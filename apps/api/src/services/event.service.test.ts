import test from 'node:test';
import assert from 'node:assert/strict';

import { eventService } from './event.service.js';

test('eventService.create assigns an event type and preserves date-only values', () => {
  const event = eventService.create({
    title: 'Technical interview',
    date: '2026-09-22',
    startTime: '14:00',
    type: 'interview',
  });

  assert.equal(event.type, 'interview');
  assert.equal(event.date, '2026-09-22');
  assert.equal(event.startTime, '14:00');
});

test('eventService.update changes an agenda event', () => {
  const event = eventService.create({ title: 'Weekly review', date: '2026-09-20' });
  const updated = eventService.update(event.id, { type: 'review', startTime: '09:00' });

  assert.ok(updated);
  assert.equal(updated?.type, 'review');
  assert.equal(updated?.startTime, '09:00');
});

test('a repeating event has its times per weekday, can skip one date, and goes away whole', () => {
  const studyGroup = eventService.create({
    title: 'Study group',
    date: '2026-10-27',
    repeat: [{ day: 2, start: '18:00', end: '19:00' }, { day: 6, start: '10:00', end: '11:00' }],
  });
  assert.equal(studyGroup.repeat?.length, 2);
  assert.deepEqual(studyGroup.skips, []);
  assert.equal(eventService.create({ title: 'Call', date: '2026-10-27' }).repeat, null);

  assert.deepEqual(eventService.update(studyGroup.id, { skips: ['2026-11-03'] })?.skips, ['2026-11-03']);
  assert.equal(eventService.update(studyGroup.id, { repeat: null })?.repeat, null);

  assert.equal(eventService.delete(studyGroup.id), true);
  assert.equal(eventService.getAll().some((e) => e.id === studyGroup.id), false);
});

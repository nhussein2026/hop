import test from 'node:test';
import assert from 'node:assert/strict';

import { opportunityService } from './opportunity.service.js';

test('opportunityService.create assigns defaults and timestamps', () => {
  const opportunity = opportunityService.create({
    title: 'Senior Frontend Engineer',
    organization: 'Northstar Labs',
    type: 'job',
    source: 'linkedin',
  });

  assert.equal(opportunity.title, 'Senior Frontend Engineer');
  assert.equal(opportunity.stage, 'saved');
  assert.equal(opportunity.priority, 'medium');
  assert.equal(opportunity.type, 'job');
  assert.ok(opportunity.id.length > 0);
  assert.ok(opportunity.createdAt.length > 0);
  assert.ok(opportunity.updatedAt.length > 0);
});

test('opportunityService.update records closedAt when the opportunity is accepted', () => {
  const opportunity = opportunityService.create({
    title: 'AI Product Engineer',
    organization: 'Signal Foundry',
    type: 'job',
  });

  const updated = opportunityService.update(opportunity.id, {
    stage: 'accepted',
  });

  assert.ok(updated);
  assert.equal(updated?.stage, 'accepted');
  assert.ok(updated?.closedAt);
});

test('opportunityService records closedAt for every terminal stage and clears it when reopened', () => {
  const opportunity = opportunityService.create({ title: 'Platform engineer', stage: 'applied' });
  const rejected = opportunityService.update(opportunity.id, { stage: 'rejected' });

  assert.ok(rejected?.closedAt);

  const reopened = opportunityService.update(opportunity.id, { stage: 'interview' });
  assert.equal(reopened?.closedAt, null);

  const createdClosed = opportunityService.create({ title: 'Expired fellowship', stage: 'expired' });
  assert.ok(createdClosed.closedAt);
});

test('stage changes are logged and the furthest stage survives closing', () => {
  const opportunity = opportunityService.create({ title: 'Backend Engineer', organization: 'Globex' });
  opportunityService.update(opportunity.id, { stage: 'applied' });
  opportunityService.update(opportunity.id, { stage: 'interview' });
  const closed = opportunityService.close(opportunity.id, 'rejected', 'Wanted more Go experience');

  assert.equal(closed?.reachedStage, 'interview');
  assert.ok(closed?.appliedDate);
  assert.deepEqual(closed?.activities.map((activity) => activity.type), ['created', 'application_submitted', 'stage_changed', 'rejection_received']);
  assert.equal(closed?.activities.at(-1)?.text, 'Closed: Rejected. Wanted more Go experience');

  const reopened = opportunityService.reopen(opportunity.id);
  assert.equal(reopened?.stage, 'interview');
  assert.equal(reopened?.closedAt, null);
});

test('preparation items and logged activity are returned with the opportunity', () => {
  const opportunity = opportunityService.create({ title: 'ML Engineer', stage: 'interview' });
  const withPrep = opportunityService.addPrepItem(opportunity.id, 'Review the system design notes');
  const item = withPrep?.prep[0];

  assert.equal(item?.done, false);
  assert.equal(opportunityService.updatePrepItem(opportunity.id, item!.id, { done: true })?.prep[0]?.done, true);

  const logged = opportunityService.logActivity(opportunity.id, { type: 'email_received', text: 'Recruiter replied', date: '2026-09-01' });
  assert.equal(logged?.activities.find((activity) => activity.type === 'email_received')?.at, '2026-09-01T12:00:00.000Z');
});

test('moving forward logs the first application once, then stage changes', () => {
  const opportunity = opportunityService.create({ title: 'Data analyst', organization: 'Acme' });
  const applied = opportunityService.update(opportunity.id, { stage: 'applied' });
  const screening = opportunityService.update(opportunity.id, { stage: 'screening' });

  assert.ok(applied?.appliedDate);
  assert.equal(screening?.reachedStage, 'screening');
  assert.deepEqual(screening?.activities.map((activity) => [activity.type, activity.text]), [
    ['created', 'Saved'],
    ['application_submitted', 'Saved → Applied'],
    ['stage_changed', 'Applied → Screening'],
  ]);
});

test('moving back is a correction: no new application, the applied date stays, and how far it got drops', () => {
  const opportunity = opportunityService.create({ title: 'Summer intern', organization: 'Globex', stage: 'applied', appliedDate: '2026-09-14' });
  const misclick = opportunityService.update(opportunity.id, { stage: 'final' });
  assert.equal(misclick?.reachedStage, 'final');

  const back = opportunityService.update(opportunity.id, { stage: 'applied' });
  assert.equal(back?.stage, 'applied');
  assert.equal(back?.appliedDate, '2026-09-14');
  assert.equal(back?.reachedStage, 'applied');
  assert.deepEqual(back?.activities.at(-1) && [back.activities.at(-1)!.type, back.activities.at(-1)!.text], ['stage_changed', 'Moved back: Final round → Applied']);
  assert.equal(back?.activities.filter((activity) => activity.type === 'application_submitted').length, 0);

  // Back before Applied and forward again is still the same application.
  opportunityService.update(opportunity.id, { stage: 'preparing' });
  const again = opportunityService.update(opportunity.id, { stage: 'applied' });
  assert.equal(again?.appliedDate, '2026-09-14');
  assert.equal(again?.activities.filter((activity) => activity.type === 'application_submitted').length, 0);
  assert.equal(again?.activities.at(-1)?.text, 'Preparing → Applied');

  // Closing now remembers where it really got to, so the Funnel counts Applied, not Final round.
  assert.equal(opportunityService.close(opportunity.id, 'rejected')?.reachedStage, 'applied');
});

/** What undo in the web app does: put back the stage, applied date and how far it got, then drop the new timeline entries. */
function undo(before: NonNullable<ReturnType<typeof opportunityService.getById>>) {
  opportunityService.update(before.id, { stage: before.stage, appliedDate: before.appliedDate, reachedStage: before.reachedStage });
  const after = opportunityService.getById(before.id)!;
  for (const activity of after.activities.filter((entry) => !before.activities.some((existing) => existing.id === entry.id))) {
    opportunityService.deleteActivity(before.id, activity.id);
  }
  return opportunityService.getById(before.id)!;
}

const snapshot = (o: NonNullable<ReturnType<typeof opportunityService.getById>>) => ({
  stage: o.stage,
  appliedDate: o.appliedDate,
  reachedStage: o.reachedStage,
  activities: o.activities.map((activity) => activity.id),
});

test('undo restores exactly how far it got, after a move either way', () => {
  // Saved before v1.5.3: moved back to Applied, but still remembered as reaching Final round.
  const opportunity = opportunityService.create({ title: 'Support engineer', organization: 'Acme', stage: 'applied', appliedDate: '2026-10-02' });
  const older = opportunityService.update(opportunity.id, { reachedStage: 'final' })!;
  assert.deepEqual([older.stage, older.reachedStage], ['applied', 'final']);

  // Undoing a move forward. The reversal is a move back, which on its own would lower it to Applied.
  opportunityService.update(opportunity.id, { stage: 'screening' });
  assert.deepEqual(snapshot(undo(older)), snapshot(older));

  // Undoing a move back. The reversal is a move forward, which on its own would make it Interview.
  const atInterview = opportunityService.update(opportunity.id, { stage: 'interview' })!;
  assert.equal(atInterview.reachedStage, 'final');
  assert.equal(opportunityService.update(opportunity.id, { stage: 'screening' })?.reachedStage, 'screening');
  assert.deepEqual(snapshot(undo(atInterview)), snapshot(atInterview));

  // Undoing the first move to Applied takes the applied date away again.
  const saved = opportunityService.create({ title: 'Research assistant', organization: 'Globex' });
  opportunityService.update(saved.id, { stage: 'applied' });
  assert.deepEqual(snapshot(undo(saved)), snapshot(saved));
});

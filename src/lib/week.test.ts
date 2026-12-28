import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastWeek, weekClosed, weekName } from './week.ts';

test('last week is the one that is completely over, across months and years', () => {
  assert.equal(lastWeek('2027-01-10'), '2026-12-28'); // Sunday: this week is still going
  assert.equal(lastWeek('2027-01-11'), '2027-01-04');
  assert.equal(weekName('2027-07-05'), '5 to 11 July');
  assert.equal(weekName('2026-12-28'), '28 December to 3 January');
});
test('the switch matters until the note exists or Monday evening passes', () => {
  const at = (t: string, written = false) => weekClosed('2027-01-04', new Date(t), written);
  assert.deepEqual([at('2027-01-10T23:30'), at('2027-01-11T03:00'), at('2027-01-11T09:00'), at('2027-01-11T09:00', true), at('2027-01-11T20:15'), at('2027-01-12T02:00'), at('2027-01-13T09:00'), at('2027-02-01T09:00')],
    [false, false, false, true, true, true, true, true]);
});

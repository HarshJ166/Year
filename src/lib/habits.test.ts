import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, dayOf, dayOfYear, longDate, weekday, yearLength } from './days.ts';
import { dayLevel, due, editHabit, markKey, thisWeek, todayList, total, unanswered, yearDots, yearSummary, type Habit, type State } from './habits.ts';

const H = (o: Partial<Habit> = {}): Habit =>
  ({ id: 'a', name: 'A', mode: 'daily', days: 0, times: 0, ask: 'night', start: '2027-01-01', end: null, ...o });
const M = (...m: [string, string, State][]) => new Map(m.map(([h, d, s]) => [markKey(h, d), s]));

test('days: 4 AM cutoff, new year, leap years', () => {
  assert.equal(dayOf(new Date(2027, 6, 15, 23, 59)), '2027-07-15');
  assert.equal(dayOf(new Date(2027, 6, 16, 0, 5)), '2027-07-15');
  assert.equal(dayOf(new Date(2027, 6, 16, 3, 59)), '2027-07-15');
  assert.equal(dayOf(new Date(2027, 6, 16, 4, 0)), '2027-07-16');
  assert.equal(dayOf(new Date(2028, 0, 1, 1, 0)), '2027-12-31');
  assert.equal(yearLength(2027), 365);
  assert.equal(yearLength(2028), 366);
  assert.equal(dayOfYear('2028-12-31'), 366);
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(weekday('2027-01-01'), 4);
  assert.equal(longDate('2027-07-15'), 'Thursday, 15 July');
});

test('schedules: chosen days, start and end', () => {
  const mwf = H({ mode: 'days', days: 0b0010101 });
  assert.equal(due(mwf, '2027-01-01'), true); // Friday
  assert.equal(due(mwf, '2027-01-02'), false);
  assert.equal(due(H({ start: '2027-01-05' }), '2027-01-04'), false);
  assert.equal(due(H({ end: '2027-01-05' }), '2027-01-06'), false);
});

test('times a week: counted by Monday week, never a miss', () => {
  const h = H({ mode: 'times', times: 3 });
  const m = M(['a', '2027-01-03', 'kept'], ['a', '2027-01-04', 'kept'], ['a', '2027-01-10', 'kept']);
  assert.equal(thisWeek(h, m, '2027-01-06'), 2);
  assert.equal(dayLevel([h], m, '2027-01-05'), 'none');
  assert.equal(dayLevel([h], m, '2027-01-04'), 4);
});

test('totals never reset, and a skip does not lower them', () => {
  const a = H(), b = H({ id: 'ab' });
  const m = M(['a', '2027-01-01', 'kept'], ['a', '2027-01-02', 'missed'], ['a', '2027-01-03', 'kept'], ['ab', '2027-01-01', 'kept']);
  assert.equal(total(a, m, '2027-01-04'), 2);
  assert.equal(total(b, m, '2027-01-04'), 1);
  assert.deepEqual(yearSummary([a], m, '2027-01-04'), { kept: 2, of: 3, skipped: 0 });
  m.set(markKey('a', '2027-01-02'), 'skipped');
  assert.deepEqual(yearSummary([a], m, '2027-01-04'), { kept: 2, of: 2, skipped: 1 });
});

test('levels and dots', () => {
  const hs = ['a', 'b', 'c', 'd'].map((id) => H({ id }));
  const d = '2027-01-01', keep = (n: number) => M(...hs.slice(0, n).map((h) => [h.id, d, 'kept'] as [string, string, State]));
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => dayLevel(hs, keep(n), d)), [0, 1, 2, 3, 4]);
  const dots = yearDots(hs, keep(4), '2027-01-02');
  assert.equal(dots.length, 365);
  assert.deepEqual(dots.slice(0, 3), [4, 'today', 'future']);
  assert.equal(yearDots(hs, keep(0), '2028-12-31').length, 366);
});

test('a new year starts its total again', () => {
  const m = M(['a', '2026-12-31', 'kept'], ['a', '2027-01-01', 'kept']);
  assert.equal(total(H({ start: '2026-12-01' }), m, '2027-01-01'), 1);
});

test('sleep is asked the next morning and never counts as left today', () => {
  const sleep = H({ id: 's', ask: 'morning' }), sugar = H(), gym = H({ id: 'g', mode: 'times', times: 3 });
  const hs = [sleep, sugar, gym];
  assert.equal(todayList(hs, M(), '2027-01-02').left, 1);
  assert.equal(todayList(hs, M(['a', '2027-01-02', 'kept']), '2027-01-02').left, 0);
  assert.deepEqual(unanswered(hs, M(), '2027-01-02').map((h) => h.id), ['s']);
  assert.equal(unanswered(hs, M(), '2027-01-01').length, 0); // it had not started the night before
  assert.equal(unanswered(hs, M(['s', '2027-01-01', 'missed']), '2027-01-02').length, 0);
});

test('changing a schedule never rewrites the past', () => {
  const mwf = H({ mode: 'days', days: 0b0010101 });
  const kept = [1, 4, 6, 8, 11, 13, 15].map((d) => ['a', `2027-01-${String(d).padStart(2, '0')}`, 'kept'] as [string, string, State]);
  const daily = editHabit(mwf, { ...mwf, mode: 'daily' }, '2027-01-16');
  assert.deepEqual(yearSummary([daily], M(...kept), '2027-01-16'), { kept: 7, of: 7, skipped: 0 });
  assert.equal(due(daily, '2027-01-14'), false);
  assert.equal(due(daily, '2027-01-16'), true);
  const again = editHabit(daily, { ...daily, mode: 'times', times: 2 }, '2027-01-16'); // changed twice in one day
  assert.equal(again.past?.length, 1);
  const later = editHabit(daily, { ...daily, mode: 'days', days: 1 }, '2027-02-01');
  assert.deepEqual([due(later, '2027-01-14'), due(later, '2027-01-19'), due(later, '2027-02-02')], [false, true, false]);
  assert.equal(editHabit(mwf, { ...mwf, name: 'B' }, '2027-01-16').past?.length, 0);
});

test('edits made while the date was wrongly ahead heal on the next edit', () => {
  const june = editHabit(H(), { ...H(), mode: 'days', days: 1 }, '2027-06-05');
  assert.equal(due(june, '2027-01-05'), true);
  const fixed = editHabit(june, { ...june, mode: 'days', days: 0b100 }, '2027-01-05'); // Wednesdays
  assert.deepEqual(['2027-01-04', '2027-01-05', '2027-01-06', '2027-05-30'].map((d) => due(fixed, d)), [true, false, true, false]);
  const future = editHabit(H({ start: '2028-03-01' }), H({ start: '2028-03-01' }), '2027-01-05');
  assert.equal(future.start, '2027-01-05');
});

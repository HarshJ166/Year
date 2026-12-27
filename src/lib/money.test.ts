import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATEGORIES, alertLevel, alerts, findDuplicate, monthLength, monthSummary, rupees, toPaise, withDefaults, type Category, type Spend } from './money.ts';

const S = (o: Partial<Spend> = {}): Spend =>
  ({ kind: 'expense', amount: 64000, category: 'Groceries', account: 'Savings', shop: 'Sharma General Store', day: '2027-07-15', time: '18:48', ref: '', ...o });
const cats = [{ id: 'Bills', name: 'Bills', limit: 1200000, fixed: true }, { id: 'Groceries', name: 'Groceries', limit: 600000, fixed: false }, { id: 'Travel', name: 'Travel', limit: 400000, fixed: false }];

test('amounts: Indian grouping both ways, and unclear text is refused', () => {
  assert.equal(toPaise('₹1,24,999.50'), 12499950);
  assert.equal(toPaise('Rs. 640'), 64000);
  assert.equal(toPaise('.5'), 50);
  assert.equal(toPaise('₹ 1,000'), 100000);
  for (const bad of ['', '0', '-5', '12.345', '1e5', 'abc', '1.2.3', '₹', '12,50', '1,5', '1,2,3', '5 5', '1,,000']) assert.equal(toPaise(bad), null, bad);
  assert.equal(rupees(12499950), '₹1,24,999.50');
  assert.equal(rupees(64000), '₹640');
  assert.equal(rupees(123456789000), '₹1,23,45,67,890');
  assert.equal(rupees(-100005), '-₹1,000.05');
});

test('month: bills stay out, refunds reduce, own transfers do not count', () => {
  const m = monthSummary([S({ amount: 100000 }), S({ kind: 'refund', amount: 20000 }), S({ kind: 'transfer', amount: 9999900 }),
    S({ category: 'Bills', amount: 960000 }), S({ day: '2027-06-30', amount: 500000 }), S({ day: '2027-07-01', amount: 50000 })], cats, '2027-07-15');
  assert.equal(m.spent, 130000);
  assert.equal(m.left, 870000);
  assert.equal(m.perDay, 54375); // 870000 over the 16 days after the 15th
  assert.equal(m.average, 8667);
  assert.equal(m.byCategory[0].spent, 960000);
  assert.deepEqual(m.accounts, [['Savings', 1090000]]);
  assert.equal(m.running.length, 15);
  assert.equal(m.running[0], 50000);
  assert.equal(m.running[14], 130000);
});

test('the daily figure holds if you spend it every day, today included', () => {
  for (const day of ['2027-07-01', '2027-07-15', '2027-07-30']) {
    const start = monthSummary([], cats, day), left = 32 - +day.slice(8);
    assert.ok(start.perDay * left <= start.limit && (start.perDay + 1) * left > start.limit);
    assert.equal(monthSummary([S({ day, amount: start.perDay })], cats, day).perDay, start.perDay);
    assert.ok(monthSummary([S({ day, amount: start.perDay + 50000 })], cats, day).perDay < start.perDay);
  }
});

test('month edges: last day, over budget, February and December', () => {
  assert.equal(monthSummary([], cats, '2027-07-31').perDay, 1000000);
  const over = monthSummary([S({ amount: 1100000 })], cats, '2027-07-15');
  assert.equal(over.left, -100000);
  assert.equal(over.perDay, 0);
  assert.deepEqual(['2027-02-10', '2028-02-10', '2027-12-10', '2027-04-10'].map(monthLength), [28, 29, 31, 30]);
});

test('duplicates: payment number, or shop, amount and minute', () => {
  assert.ok(findDuplicate(S({ ref: 'UPI 123' }), [S({ ref: 'upi123', time: '10:00' })]));
  assert.ok(findDuplicate(S({ ref: '1' }), [S({ ref: '2' })])); // apps show different numbers for one payment
  assert.equal(findDuplicate(S({ ref: '1', time: '18:50' }), [S({ ref: '2' })]), undefined);
  assert.ok(findDuplicate(S({ shop: 'SHARMA GENERAL STORE' }), [S({ ref: '9' })]));
  assert.equal(findDuplicate(S({ time: '18:49' }), [S()]), undefined);
});

test('alerts at 80% and 100%', () => {
  assert.deepEqual([79999, 80000, 99999, 100000].map((n) => alertLevel(n, 100000)), [0, 80, 80, 100]);
  assert.equal(alertLevel(500, 0), 0);
});

test('budget alerts: bills count only once they are over', () => {
  const at = (category: string, amount: number) => alerts([S({ category, amount })], cats, '2027-07-15').map((a) => [a.name, a.level]);
  assert.deepEqual(at('Groceries', 480000), [['Groceries', 80]]);
  assert.deepEqual(at('Groceries', 600000), [['Groceries', 100]]);
  assert.deepEqual(at('Bills', 1200000), []);
  assert.deepEqual(at('Bills', 1200100), [['Bills', 100]]);
  assert.deepEqual(at('Travel', 100), []);
});

test('defaults: stored changes win, new ones follow, removed ones keep their name', () => {
  const list = withDefaults<Category>(CATEGORIES, new Map([['z', { name: 'Gifts', limit: 5, fixed: false }], ['c1', { name: 'Food', limit: 0, fixed: false, gone: true }]]));
  assert.deepEqual(list.map((c) => c.name), ['Bills', 'Food', 'Eating out', 'Travel', 'Shopping', 'Health', 'Gifts']);
  assert.equal(list[1].gone, true);
});

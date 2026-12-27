import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACCOUNTS, CATEGORIES, findDuplicate, type Spend } from './money.ts';
import { draftFrom, type Receipt } from './receipt.ts';

const R = (o: Partial<Receipt> = {}): Receipt => ({ status: 'paid', amount: '100', to: 'Station Snacks', from: 'Asha Rao', account: 'Test Bank - 1234', ref: '000011112222', date: '2026-12-27', time: '17:40', category: 'Eating out', ...o });
const my = { spends: [] as Spend[], categories: CATEGORIES, accounts: ACCOUNTS, today: '2026-12-28', now: '09:15' };

test('a clear receipt fills everything, and asks about a bank it has not seen', () => {
  const { spend, text, note } = draftFrom(R(), my);
  assert.deepEqual(spend, { kind: 'expense', amount: 10000, category: 'c2', account: 'a0', shop: 'Station Snacks', day: '2026-12-27', time: '17:40', ref: '000011112222', from: 'Test Bank - 1234' });
  assert.equal(text, '100');
  assert.match(note, /Test Bank - 1234/);
});
test('it remembers the account and category chosen last time', () => {
  const saved = { ...draftFrom(R(), my).spend, account: 'a1', category: 'c1' };
  const next = draftFrom(R({ account: 'TEST BANK 1234', to: 'station snacks', ref: '9' }), { ...my, spends: [saved] });
  assert.equal(next.spend.account, 'a1'); assert.equal(next.spend.category, 'c1'); assert.equal(next.note, '');
  assert.equal(draftFrom(R(), { ...my, accounts: [...ACCOUNTS, { id: 'z', name: 'Salary 1234' }] }).spend.account, 'z');
  assert.ok(findDuplicate(draftFrom(R({ time: '' }), my).spend, [saved]));
});
test('unreadable or impossible values are never made up', () => {
  for (const date of ['', '2026-02-30', '2027-05-01', '2019-01-01', 'yesterday']) {
    const d = draftFrom(R({ date }), my);
    assert.equal(d.spend.day, '2026-12-28', date); assert.match(d.note, /the date/);
  }
  const d = draftFrom(R({ amount: 'one hundred', time: '25:00', category: 'Rockets' }), my);
  assert.equal(d.spend.amount, 0); assert.equal(d.text, ''); assert.equal(d.spend.time, '09:15'); assert.equal(d.spend.category, '');
  assert.match(d.note, /the amount or the time, so check those/);
  assert.match(draftFrom(R({ date: '2026-12-28', time: '23:59' }), my).note, /the time/);
  assert.equal(draftFrom(R({ amount: '₹1,24,999.50' }), my).text, '1,24,999.50');
});
test('refunds, own transfers and failed payments', () => {
  const refund = draftFrom(R({ status: 'refund', from: 'Big Shop', to: 'Asha Rao' }), my).spend;
  assert.equal(refund.kind, 'refund'); assert.equal(refund.shop, 'Big Shop');
  const own = draftFrom(R({ to: 'ASHA RAO' }), my).spend;
  assert.equal(own.kind, 'transfer'); assert.equal(own.category, '');
  assert.match(draftFrom(R({ status: 'failed' }), my).note, /looks failed/);
  assert.match(draftFrom(R({ status: 'failed', date: '', time: '' }), my).note, /looks failed.*the date or the time/);
  for (const status of ['', 'declined']) assert.match(draftFrom(R({ status }), my).note, /couldn’t tell whether/);
  assert.match(draftFrom(R({ account: '' }), my).note, /couldn’t read the account/);
  assert.match(draftFrom(R({ status: 'refund' }), my).note, /paid into Test Bank/);
  assert.match(draftFrom(R({ status: 'not_a_payment' }), my).note, /doesn’t look like a payment/);
});

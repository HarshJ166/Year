import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AWAY, step, type Lock } from './lock.ts';

const open: Lock = { now: 'open', left: 0 }, after = (ms: number) => step(step(open, 'background', 1000), 'active', 1000 + ms).now;
test('covers at once, locks after a minute away, and only unlocking opens it', () => {
  assert.equal(step(open, 'background', 5).now, 'covered');
  assert.equal(after(AWAY - 1), 'open');
  assert.equal(after(AWAY), 'locked');
  assert.equal(after(-1), 'locked');
  const locked: Lock = { now: 'locked', left: 0 };
  for (const app of ['background', 'active', 'inactive']) assert.equal(step(locked, app, 9e12), locked);
  assert.equal(step(step(step(open, 'background', 0), 'background', AWAY), 'active', AWAY).now, 'locked');
});

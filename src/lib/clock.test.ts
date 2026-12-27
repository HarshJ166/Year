import assert from 'node:assert/strict';
import { test } from 'node:test';
import { maybeLate } from './clock.ts';

test('a late reminder is left alone for 90 minutes, also across midnight', () => {
  const at = (h: number, m: number) => maybeLate('23:30', new Date(2027, 0, 5, h, m));
  assert.deepEqual([at(23, 29), at(23, 30), at(23, 35), at(0, 59), at(1, 0), at(12, 0)], [false, true, true, true, false, false]);
});

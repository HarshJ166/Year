import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toCsv } from './csv.ts';

test('export keeps every record, with quotes and commas safe', () => {
  const row = (kind: string, id: string, data: object) => ({ kind, id, data: JSON.stringify(data), updated_at: 1 });
  const out = toCsv([row('habit', 'h1', { name: 'Read "20", pages', start: '2027-01-01', end: null }), row('mark', 'h1|2027-01-02', { state: 'kept' }),
    row('todo', 't', { title: 'Call Mummy', done: true, day: '2027-01-02' }),
    row('entry', '2027-01-02', { mood: 3, text: 'Long day.\nThe walk helped.', weekly: false }),
    row('spend', 's', { kind: 'refund', amount: 64050, category: 'c1', account: 'a2', shop: 'Sharma Store', day: '2027-01-03', time: '10:00', ref: '' })]).split('\r\n');
  assert.match(toCsv([row('week', '2027-01-04', { title: 'Calm', cameUp: 'Work.', helped: '', next: 'Walk.' })]), /"week","2027-01-04","Calm","Work. Walk."/);
  assert.equal(out.length, 6);
  assert.match(out[4], /^"entry","2027-01-02","Good","Long day.\nThe walk helped."/);
  assert.match(out[5], /^"spend","2027-01-03","Sharma Store","refund, Groceries, Cash","-640.50","s"/);
  assert.match(out[1], /"Read ""20"", pages","active"/);
  assert.match(out[2], /^"mark","2027-01-02","Read ""20"", pages","kept"/);
  assert.match(out[3], /"Call Mummy","done"/);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, beforeEach, test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import type { Env } from './auth.ts';
import { journalDay, weekly } from './week.ts';

const proxy = await getPlatformProxy<Env>({ persist: false, remoteBindings: false }), DB = proxy.env.DB;
after(() => proxy.dispose());
await DB.batch(readFileSync(new URL('../migrations/0001_start.sql', import.meta.url), 'utf8').replace(/^--.*$/gm, '').split(';').filter((x) => x.trim()).map((x) => DB.prepare(x)));
await DB.batch([['me', 'me@example.com'], ['other', 'other@example.com']].map(([id, email]) => DB.prepare("INSERT INTO user VALUES (?, 'x', ?, 1, NULL, '', '')").bind(id, email)));

await DB.prepare("INSERT INTO session VALUES ('s', '2027-03-01T00:00:00.000Z', 's', '', '', NULL, NULL, 'me')").run();

const good = { risk: false, title: 'Walks helped.', cameUp: 'Work.', helped: 'Walking.', next: 'Walk.' };
let answer: unknown, asked: string[], seq = 0;
const env = { DB, ALLOWED_EMAIL: 'me@example.com', AI: { run: async (_: string, body: unknown) => { asked.push(JSON.stringify(body)); if (answer instanceof Error) throw answer; return { response: answer }; } } } as unknown as Env;
beforeEach(async () => { answer = good; asked = []; await DB.exec('DELETE FROM records'); });
const entry = (id: string, text: string, weekly = true, { user = 'me', deleted = 0, kind = 'entry' } = {}) => DB.prepare("INSERT INTO records VALUES (?, ?, ?, ?, 1, ?, ?, 'a', '{}', 0, 1)")
  .bind(user, kind, id, JSON.stringify({ mood: 2, text, weekly }), deleted, ++seq).run();
const notes = async () => (await DB.prepare("SELECT user_id, id, data, deleted, seq FROM records WHERE kind = 'week'").all<{ user_id: string; id: string; data: string; deleted: number; seq: number }>()).results;
const MONDAY = Date.parse('2027-01-11T04:15:00+05:30');

test('the week turns over at 4 AM on Monday in India', () => {
  assert.equal(journalDay(Date.parse('2027-01-11T03:59:00+05:30')), '2027-01-10');
  assert.equal(journalDay(MONDAY), '2027-01-11');
});
test('only my marked entries from last week reach the AI', async () => {
  await entry('2027-01-04', 'first day'); await entry('2027-01-10', 'last day');
  await entry('2027-01-05', 'PRIVATE', false); await entry('2027-01-06', 'DELETED', true, { deleted: 1 });
  await entry('2027-01-03', 'BEFORE'); await entry('2027-01-11', 'AFTER'); await entry('2027-01-07', 'STRANGER', true, { user: 'other' }); await entry('2027-01-08', 'NOTE', true, { kind: 'note' });
  await weekly(env, MONDAY);
  assert.equal(asked.length, 2);
  for (const a of asked) assert.match(a, /first day.*last day/);
  assert.doesNotMatch(asked.join(), /PRIVATE|DELETED|BEFORE|AFTER|STRANGER|NOTE/);
  const [n, ...more] = await notes();
  assert.deepEqual([more.length, n.user_id, n.id], [0, 'me', '2027-01-04']);
  assert.deepEqual(JSON.parse(n.data), { title: 'Walks helped.', cameUp: 'Work.', helped: 'Walking.', next: 'Walk.' });
  assert.ok(n.seq > seq, 'devices will see it as new');
});
test('it is written once, and a deleted note stays deleted', async () => {
  await entry('2027-01-04', 'x');
  await weekly(env, MONDAY); await weekly(env, MONDAY + 72e5);
  await DB.exec("UPDATE records SET deleted = 1 WHERE kind = 'week'");
  await weekly(env, MONDAY + 144e5);
  assert.equal(asked.length, 2); assert.equal((await notes())[0].deleted, 1);
});
test('nothing marked, or no words, asks nothing', async () => {
  await entry('2027-01-04', 'x', false); await entry('2027-01-05', '  ');
  await weekly(env, MONDAY);
  assert.equal(asked.length, 0); assert.equal((await notes()).length, 0);
});
test('a failed or unusable answer stores nothing, so the next run tries again', async () => {
  await entry('2027-01-04', 'x');
  for (const bad of [new Error('busy'), 'sorry', {}, { ...good, title: '' }, { ...good, risk: undefined }]) { answer = bad; await assert.rejects(weekly(env, MONDAY)); }
  assert.equal((await notes()).length, 0);
  answer = '```json\n' + JSON.stringify(good) + '\n```'; await weekly(env, MONDAY);
  assert.equal((await notes()).length, 1);
});
test('signs of danger give help and no analysis', async () => {
  await entry('2027-01-04', 'x'); answer = { ...good, risk: true };
  await weekly(env, MONDAY);
  const help = { risk: true, title: '', cameUp: '', helped: '', next: '' };
  assert.deepEqual(JSON.parse((await notes())[0].data), help);
});
test('safety is asked on its own first, and either answer can bring help', async () => {
  const run = async (first: unknown, second: unknown) => {
    await DB.exec("DELETE FROM records WHERE kind = 'week'"); asked = [];
    await weekly({ ...env, AI: { run: async (_: string, b: { messages: { content: string }[] }) => { asked.push(b.messages[0].content); return { response: b.messages[0].content.includes('is the writer at risk?') ? first : second }; } } } as unknown as Env, MONDAY);
    return JSON.parse((await notes())[0].data);
  };
  await entry('2027-01-04', 'x');
  assert.equal((await run({ risk: false }, good)).title, 'Walks helped.'); assert.equal(asked.length, 2);
  assert.equal((await run({ risk: false }, { ...good, helped: '""' })).helped, '', 'a pair of quote marks means nothing helped');
  assert.equal((await run({ risk: true }, good)).risk, true); assert.equal(asked.length, 1);
  assert.equal((await run({ risk: false }, { ...good, risk: true })).risk, true);
  for (const bad of [null, {}, { risk: 'maybe' }]) await assert.rejects(run(bad, good));
  assert.equal((await notes()).length, 0);
});
test('signed out everywhere, nothing is read', async () => {
  await entry('2027-01-04', 'x');
  await weekly(env, Date.parse('2027-03-01T04:15:00+05:30') + 7 * 864e5);
  await DB.exec("UPDATE session SET expiresAt = '2027-01-01T00:00:00.000Z'"); await weekly(env, MONDAY);
  await DB.exec("UPDATE session SET expiresAt = '2027-03-01T00:00:00.000Z'");
  assert.equal(asked.length, 0);
});
test('every word of a long entry is read', async () => {
  await entry('2027-01-04', 'a'.repeat(99_000) + 'THE END');
  await weekly(env, MONDAY);
  assert.equal(asked.length, 6); assert.match(asked[2], /THE END/); assert.match(asked[5], /THE END/);
  await DB.exec("DELETE FROM records"); asked = [];
  await entry('2027-01-04', Array.from({ length: 9000 }, (_, i) => `word${i}`).join(' ') + ' 🔪'); // each word is unique
  await weekly(env, MONDAY);
  const calls = asked.map((a) => a.replace(/"}.{1,60}"text\\":\\"/g, '"}"'));
  for (let i = 0; i < 8990; i++) assert.ok(calls.some((a) => a.includes(`word${i} word${i + 1} word${i + 2} word${i + 3} word${i + 4} word${i + 5}`)), `words from ${i}`);
  assert.ok(calls.at(-1)!.includes('🔪'));
  await DB.exec("DELETE FROM records WHERE kind = 'week'");
  let n = 0; await weekly({ ...env, AI: { run: async () => ({ response: { ...good, risk: ++n === 3 } }) } } as unknown as Env, MONDAY);
  assert.equal(JSON.parse((await notes())[0].data).risk, true);
});

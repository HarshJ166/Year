// Calls the Worker's own handler with a throwaway database: npm test
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { after, before, test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import { allowed, createAuth, type Env } from './auth.ts';
import app from './index.ts';
import type { sync } from './sync.ts';

const secret = 'test-only-secret-test-only-secret-00', ME = 'me@example.com';
const sql = readFileSync(new URL('../migrations/0001_start.sql', import.meta.url), 'utf8');
const vars = { ALLOWED_EMAIL: ME, BETTER_AUTH_SECRET: secret, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', BASE_URL: 'http://localhost' };
const env = (db: DatabaseSync) => ({ ...vars, DB: db }) as unknown as Env;

test('only the allowed, verified Google address can become a user', async () => {
  const db = new DatabaseSync(':memory:'); db.exec(sql);
  const { internalAdapter } = await createAuth(env(db)).$context;
  const make = (email: string, emailVerified = true) => internalAdapter.createUser({ email, emailVerified, name: "x" }, undefined as never);
  await make('other@example.com');
  await make(ME, false);
  assert.equal(db.prepare('SELECT count(*) n FROM user').get()!.n, 0);
  await make(ME);
  assert.equal(db.prepare('SELECT count(*) n FROM user').get()!.n, 1);
  assert.equal(allowed(env(db), { email: 'ME@example.com ', emailVerified: true }), true);
});

const signed = (token: string) => `better-auth.session_token=${encodeURIComponent(`${token}.${createHmac('sha256', secret).update(token).digest('base64')}`)}`;
const row = (id: string, updated_at: number, n = 1, deleted = 0) => ({ kind: 'habit', id, data: JSON.stringify({ n }), updated_at, deleted, base: 0 });
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>, live: Env;
const call = (body: unknown, cookie = signed('mine'), type = 'application/json') =>
  app.request('http://localhost/api/sync', { method: 'POST', headers: { cookie, 'content-type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) }, live);
const good = async (since: number, changes: object[] = [], device = 'a') => {
  const r = await call({ since, now: Date.now(), device, changes });
  assert.equal(r.status, 200);
  return await r.json() as Awaited<ReturnType<typeof sync>>;
};

before(async () => {
  proxy = await getPlatformProxy<Env>({ persist: false, remoteBindings: false });
  live = { ...vars, DB: proxy.env.DB } as Env;
  const now = new Date().toISOString(), at = (days: number) => new Date(Date.now() + days * 864e5).toISOString();
  const user = (id: string, email: string) => `INSERT INTO user VALUES ('${id}','x','${email}',1,NULL,'${now}','${now}')`;
  const session = (id: string, u: string, exp: string) => `INSERT INTO session VALUES ('${id}','${exp}','${id}','${now}','${now}',NULL,NULL,'${u}')`;
  const statements = [...sql.replace(/^--.*$/gm, '').split(';').filter((x) => x.trim()), user('me', ME), user('other', 'other@example.com'),
    session('mine', 'me', at(1)), session('theirs', 'other', at(1)), session('expired', 'me', at(-1))];
  await live.DB.batch(statements.map((x) => live.DB.prepare(x)));
});
after(() => proxy.dispose());

test('sync refuses everyone but a signed-in owner', async () => {
  const empty = { since: 0, now: 0, device: 'a', changes: [] };
  assert.equal((await call(empty, '')).status, 401);
  assert.equal((await call(empty, 'better-auth.session_token=mine.forged')).status, 401);
  assert.equal((await call(empty, signed('expired'))).status, 401);
  assert.equal((await call(empty, signed('theirs'))).status, 403);
  assert.equal((await call(empty, undefined, 'text/plain')).status, 415);
  assert.equal((await app.request('http://localhost/api/sync', { method: 'POST' }, { DB: live.DB } as Env)).status, 503);
  assert.equal((await call(empty)).status, 200);
});
test('bad requests are refused', async () => {
  const bad = ['nope', {}, { since: -1, now: 0, device: 'a', changes: [] }, { since: 0, now: 0, changes: [] }, { since: 0, now: 0, device: 'a"b', changes: [] }, { since: 0, now: 0, device: 'a', changes: [{ ...row('a', 1), base: -1 }] }, { since: 0, now: 0, device: 'a', changes: [{ ...row('a', 1), kind: 'user' }] }, { since: 0, now: 0, device: 'a', changes: [{ ...row('a', 1), data: 'x' }] },
    { since: 0, now: 0, device: 'a', changes: [{ ...row('a', 1.5) }] }, { since: 0, now: 0, device: 'a', changes: Array(501).fill(row('a', 1)) }];
  for (const b of bad) assert.equal((await call(b)).status, 400);
});
test('the newest change wins, deletions travel, and only news comes back', async () => {
  const a = await good(0, [row('a', 100), row('b', 100)]);
  assert.equal(a.rows.length, 2);
  const b = await good(a.cursor, [row('a', 50, 9)], 'b');
  assert.deepEqual([b.kept[0].data, b.rows.length], ['{"n":1}', 0]);
  const c = await good(a.cursor, [row('a', 200, 2), row('b', 300, 1, 1)]);
  assert.deepEqual(c.rows.map((r) => [r.id, r.data, r.deleted]), [['a', '{"n":2}', 0], ['b', '{"n":1}', 1]]);
  assert.equal((await good(c.cursor)).rows.length, 0);
});
test('a clock running ahead cannot win for ever', async () => {
  const { kept } = await good(0, [row('ahead', Date.now() + 1e10)]);
  assert.ok(kept[0].updated_at <= Date.now());
});
test('more than a page arrives over several requests, each row once', async () => {
  for (let i = 0; i < 3; i++) await good(1e9, Array.from({ length: 400 }, (_, j) => row(`p${i}-${j}`, 100)));
  const seen: string[] = []; let since = 0, more = true;
  while (more) { const r = await good(since); seen.push(...r.rows.map((x) => x.id)); since = r.cursor; more = r.more; }
  assert.equal(new Set(seen).size, seen.length);
  assert.equal(seen.filter((x) => x.startsWith('p')).length, 1200);
});
test('strangers cannot fill the database, and repeated sign-ins are slowed', async () => {
  const go = (ip: string) => app.request('http://localhost/api/auth/sign-in/social', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost', 'cf-connecting-ip': ip },
    body: JSON.stringify({ provider: 'google', callbackURL: '/profile' }) }, live);
  const codes: number[] = [];
  for (let i = 0; i < 5; i++) codes.push((await go('203.0.113.7')).status);
  assert.deepEqual(codes, [200, 200, 200, 429, 429]);
  assert.equal((await go('203.0.113.8')).status, 200);
  assert.equal((await live.DB.prepare('SELECT count(*) n FROM verification').first<{ n: number }>())!.n, 0);
  const evil = await app.request('http://localhost/api/auth/sign-in/social', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example', 'cf-connecting-ip': '203.0.113.9' },
    body: JSON.stringify({ provider: 'google', callbackURL: 'https://evil.example/' }) }, live);
  assert.equal(evil.status, 403);
});

test('receipts: owner only, checked both ways, and nothing is stored', async () => {
  const image = 'data:image/jpeg;base64,aGk=', ask = { image, today: '2026-12-28', categories: ['Bills'] };
  let answer: unknown = { response: { status: 'paid', amount: 100, to: 'x'.repeat(500), extra: 'no' } }, calls = 0;
  const env = { ...live, AI: { run: async () => { calls++; if (answer instanceof Error) throw answer; return answer; } } } as unknown as Env;
  const post = (body: unknown, cookie = signed('mine'), type = 'application/json') =>
    app.request('http://localhost/api/receipt', { method: 'POST', headers: { cookie, 'content-type': type }, body: JSON.stringify(body) }, env);
  assert.equal((await post(ask, '')).status, 401);
  assert.equal((await post(ask, signed('theirs'))).status, 403);
  assert.equal((await post(ask, undefined, 'text/plain')).status, 415);
  for (const bad of [null, {}, { ...ask, image: 'https://example.com/a.png' }, { ...ask, image: 'data:text/html;base64,aGk=' }, { ...ask, today: 'now' }, { ...ask, categories: [1] }]) assert.equal((await post(bad)).status, 400);
  assert.equal((await post({ ...ask, image: image + 'A'.repeat(2_600_000) })).status, 413);
  assert.equal(calls, 0);
  const got = await (await post(ask)).json() as Record<string, string>;
  assert.equal(got.amount, '100'); assert.equal(got.to.length, 100); assert.equal(got.ref, ''); assert.equal('extra' in got, false);
  answer = { response: '```json\n{"amount":"5"}\n```' }; assert.equal((await (await post(ask)).json() as Record<string, string>).amount, '5');
  answer = { response: 'sorry' }; assert.equal((await post(ask)).status, 502);
  answer = new Error('AiError: 4006: you have used up your daily free allocation'); assert.equal((await post(ask)).status, 429);
  answer = new Error('boom'); assert.equal((await post(ask)).status, 502);
});

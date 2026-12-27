// Two pretend devices run the app's real storage code (src/db.ts) against the server's real sync().
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { after, before, test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import { parse, sync } from './sync.ts';

const fakes: Record<string, string> = {
  'expo-sqlite': `import { DatabaseSync } from 'node:sqlite';
    export const openDatabaseSync = () => { const d = new DatabaseSync(':memory:'); return {
      execSync: (q) => d.exec(q), runSync: (q, ...a) => d.prepare(q).run(...a), getAllSync: (q, ...a) => d.prepare(q).all(...a),
      getFirstSync: (q, ...a) => d.prepare(q).get(...a) ?? null, withTransactionSync: (f) => { d.exec('BEGIN'); f(); d.exec('COMMIT'); } }; };`,
  react: 'export const useSyncExternalStore = () => 0;',
  'react-native': `export const Platform = { OS: 'android' };`,
};
registerHooks({ resolve: (name, ctx, next) => fakes[name] ? { url: `data:text/javascript,${encodeURIComponent(fakes[name])}`, shortCircuit: true } : next(name, ctx) });

let proxy: any, user = 0;
const realNow = Date.now;
before(async () => {
  proxy = await getPlatformProxy({ persist: false, configPath: new URL('../wrangler.jsonc', import.meta.url).pathname });
  const sql = readFileSync(new URL('../migrations/0001_start.sql', import.meta.url), 'utf8');
  await proxy.env.DB.exec(sql.slice(sql.indexOf('CREATE TABLE records')).replace(/ REFERENCES user \(id\) ON DELETE CASCADE/, '').replace(/\n/g, ' '));
});
after(() => proxy.dispose());

let time = realNow(), made = 0;
/** clock is how far this device's clock is ahead, in ms. */
async function device(start = 0) {
  let clock = start;
  const device = `d${made}`, db = await import(`../../src/db.ts?${made++}`);
  const as = <X>(f: () => X): X => { Date.now = () => (time += 10) + clock; try { return f(); } finally { Date.now = realNow; } };
  /** upload is how long the request takes to arrive; during runs while it is on its way. */
  const stalled: (() => Promise<unknown>)[] = [];
  /** stall: the request gives up here but reaches the server later, whenever late() is called. */
  const once = async ({ during, lost = false, upload = 0, stall = false }: { during?: () => void; lost?: boolean; upload?: number; stall?: boolean } = {}) => {
    const sent = db.unsent(), since = Number(db.device('cursor') ?? 0);
    const body = parse({ since, now: as(() => Date.now()), device, changes: sent });
    assert.ok(body);
    during?.();
    time += upload;
    const arrive = () => {
      Date.now = () => (time += 10);
      const answer = sync(proxy.env.DB, `u${user}`, body); // reads the server's clock at once
      Date.now = realNow;
      return answer;
    };
    if (stall || lost) stalled.push(arrive);
    if (stall) return false;
    const a = await arrive();
    if (!lost) db.receive(sent, a.kept, a.rows, a.cursor);
    return !lost && (a.more || sent.length > 0);
  };
  return {
    db, once, async late() { for (const x of stalled.splice(0)) await x(); }, setClock: (ms: number) => { clock = ms; }, write: (text: string, id = 'd') => as(() => db.put('entry', id, { mood: null, text, weekly: false })), drop: (id = 'd') => as(() => db.remove('entry', id)),
    read: (id = 'd') => db.all('entry').get(id)?.text, async sync() { let n = 0; while (await once()) assert.ok(++n < 20, 'endless loop'); },
  };
}
const DAY = 864e5;

for (const [ca, cb] of [[0, 0], [-3000, 0], [DAY, 0], [0, DAY], [-DAY, DAY]]) test(`the later edit wins with clocks ${ca / 1000}s and ${cb / 1000}s out`, async () => {
  user++;
  const a = await device(ca), b = await device(cb);
  a.write('one'); await a.sync(); await b.sync();
  b.write('two'); await b.sync(); await a.sync();
  assert.equal(a.read(), 'two');
  a.write('three'); await a.sync(); await b.sync();
  assert.equal(b.read(), 'three');
  a.write('offline, earlier'); b.write('offline, later'); await b.sync(); await a.sync(); await b.sync();
  assert.deepEqual([a.read(), b.read()], ['offline, later', 'offline, later']);
  a.drop(); await a.sync(); await b.sync();
  assert.equal(b.read(), undefined);
});
test('an edit made while a request is away is kept, even with a slow clock', async () => {
  user++;
  const a = await device(-3000), b = await device();
  a.write('start'); await a.sync(); await b.sync();
  b.write('from b'); await b.sync();
  a.write('a1');
  await a.once({ during: () => a.write('a2') });
  assert.equal(a.read(), 'a2');
  await a.sync(); await b.sync();
  assert.equal(b.read(), 'a2');
});
test('a lost reply does not make an old edit new again', async () => {
  user++;
  const a = await device(DAY), b = await device();
  a.write('old'); await a.once({ lost: true });
  await b.sync(); b.write('newer'); await b.sync();
  await a.sync(); await b.sync();
  assert.deepEqual([a.read(), b.read()], ['newer', 'newer']);
});
test('the longest entry of awkward characters still backs up, with everything else', async () => {
  user++;
  const a = await device(), b = await device();
  a.write('"'.repeat(100_000), 'x'); a.write('\n'.repeat(100_000), 'y'); a.write('न'.repeat(100_000), 'z'); a.write('hello');
  await a.sync(); await b.sync();
  assert.deepEqual([b.read('x').length, b.read('y').length, b.read('z').length, b.read()], [100_000, 100_000, 100_000, 'hello']);
});
test('an edit made during a slow upload survives a fast one after it, also when the reply is lost', async () => {
  for (const lost of [false, true]) {
    user++;
    const a = await device(), b = await device();
    a.write('First part.');
    await a.once({ upload: 15_000, lost, during: () => a.write('First part. Second part.') });
    await a.sync(); await b.sync();
    assert.deepEqual([a.read(), b.read()], ['First part. Second part.', 'First part. Second part.']);
    a.write('x'); await a.once({ upload: 15_000, lost, during: () => a.drop() }); await a.sync(); await b.sync();
    assert.deepEqual([a.read(), b.read()], [undefined, undefined]);
  }
});
test('an edit made on a slow clock survives the clock being corrected', async () => {
  user++;
  const a = await device(-DAY), b = await device();
  a.write('one'); await a.sync();
  a.write('two'); a.setClock(0); await a.sync(); await b.sync();
  assert.deepEqual([a.read(), b.read()], ['two', 'two']);
});
test('random edits, delays, lost replies and wrong clocks always end the same everywhere', async () => {
  let seed = 7;
  const r = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 25; round++) {
    user++;
    const all = [await device(r(3) * 60_000 - 60_000), await device(), await device(-r(5000))];
    for (let i = 0; i < 12; i++) {
      const d = all[r(3)], edit = () => r(4) ? d.write(`${round}.${i}.${r(1000)}`) : d.drop();
      time += r(4000);
      if (r(2)) edit();
      if (r(2)) await d.once({ lost: !r(4), upload: r(8000), during: r(2) ? edit : undefined });
    }
    for (let i = 0; i < 2; i++) for (const d of all) await d.sync();
    assert.equal(new Set(all.map((d) => d.read())).size, 1);
    all[1].write(`${round} last`); for (const d of [all[1], all[0], all[2]]) await d.sync();
    assert.deepEqual(all.map((d) => d.read()), Array(3).fill(`${round} last`));
  }
});
test('late copies never undo an edit made on top of them', async () => {
  for (const how of [{ stall: true, upload: 8000 }, { lost: true }]) {
    user++;
    const a = await device(), b = await device();
    a.write('v1'); await a.once(how); await a.sync(); await b.sync();
    b.write('v2'); await b.sync();
    time += 60_000; await a.late(); await a.sync(); await b.sync();
    assert.deepEqual([a.read(), b.read()], ['v2', 'v2']);
  }
  user++; // stored, reply lost; edited elsewhere; then a slow retry on a corrected clock
  const a = await device(DAY), b = await device();
  a.write('v1'); await a.once({ lost: true }); await b.sync(); b.write('v2'); await b.sync();
  a.setClock(0); await a.once({ upload: 60_000 }); await a.sync(); await b.sync();
  assert.deepEqual([a.read(), b.read()], ['v2', 'v2']);
});
test('no text ever loses to the older text it was written on, whatever the network and clocks do', async () => {
  let seed = 11;
  const r = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 60; round++) {
    user++;
    const all = [await device(r(3) * 60_000 - 60_000), await device(), await device(-r(5000))], replaced = new Set<string>();
    for (let i = 0; i < 14; i++) {
      const d = all[r(3)], edit = () => { if (d.read()) replaced.add(d.read()!); d.write(`${round}.${i}.${r(1000)}`); };
      time += r(4000);
      if (r(2)) edit();
      if (!r(12)) d.setClock(r(3) * 30_000);
      if (!r(3)) await all[r(3)].late();
      if (r(3)) await d.once({ lost: !r(4), stall: !r(5), upload: r(9000), during: r(3) ? undefined : edit });
    }
    for (let i = 0; i < 2; i++) for (const d of all) { await d.late(); await d.sync(); }
    for (const d of all) await d.sync();
    const [x, y, z] = all.map((d) => d.read());
    assert.ok(x === y && y === z, `${x} ${y} ${z}`);
    assert.ok(!x || !replaced.has(x), `round ${round}: ${x} came back`);
  }
});
test('an edit survives a clock being corrected and then a lost reply', async () => {
  for (const ahead of [60_000, DAY]) {
    user++;
    const a = await device(ahead), b = await device();
    a.write('v1'); await a.sync(); await b.sync(); b.write('v2'); await b.sync();
    a.setClock(0); await a.sync();
    a.write('v3'); await a.once({ lost: true }); a.write('v3 + more'); await a.once({ lost: true }); a.write('v3 + more + more');
    await a.sync(); await a.late(); await a.sync(); await b.sync();
    assert.deepEqual([a.read(), b.read()], ['v3 + more + more', 'v3 + more + more']);
  }
});

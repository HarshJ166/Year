import * as SQLite from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import type { Habit, State } from './lib/habits.ts';
import type { Account, Category, Spend } from './lib/money.ts';
import type { Week } from './lib/week.ts';

// One table for every kind of record keeps sync and export to a single code path.
// ponytail: everything is held in memory; fine for one person's years, page by kind if it ever isn't.
export type Todo = { title: string; done: boolean; day: string };
/** One per day, with the day as its id. Mood runs from 0 (heavy) to 4 (light). */
export type Entry = { mood: number | null; text: string; weekly: boolean };
export type Note = { text: string; day: string };
export type Kinds = { habit: Habit; mark: { state: State }; todo: Todo; entry: Entry; note: Note; spend: Spend; category: Category; account: Account; week: Week; setting: { value: string } };
export type Kind = keyof Kinds;
export type Row = { kind: string; id: string; data: string; updated_at: number; deleted: number };
export type Change = Row & { base: number };
export type Stored = Row & { seq: number };

let db: SQLite.SQLiteDatabase;
const setUp = () => {
  db = SQLite.openDatabaseSync('year.db');
  db.execSync(`PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS records (
  kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL,
  updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, dirty INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (kind, id));
CREATE TABLE IF NOT EXISTS device (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  // base is the server's version an edit was made on. The first release did not have it.
  if (!db.getAllSync<{ name: string }>('PRAGMA table_info(records)').some((c) => c.name === 'base')) db.execSync('ALTER TABLE records ADD COLUMN base INTEGER NOT NULL DEFAULT 0');
};
// Android opens at once, which the widget relies on. The browser must load its database worker first.
export const opened: Promise<void> | null = Platform.OS === 'web' ? SQLite.openDatabaseAsync('year.db').then(setUp) : (setUp(), null);

let version = 0;
const listeners = new Set<() => void>();
let cache: { [K in Kind]?: Map<string, Kinds[K]> } = {};

/** Forget what is in memory: another process, such as the widget, may have written since. */
export function reload() {
  cache = {};
  version++;
  listeners.forEach((l) => l());
}
export function all<K extends Kind>(kind: K): Map<string, Kinds[K]> {
  let m = cache[kind] as Map<string, Kinds[K]> | undefined;
  if (!m) {
    m = new Map(db.getAllSync<Row>('SELECT * FROM records WHERE kind = ? AND deleted = 0 ORDER BY rowid', kind)
      .map((r) => [r.id, JSON.parse(r.data)]));
    (cache as Record<string, unknown>)[kind] = m;
  }
  return m;
}
export function put<K extends Kind>(kind: K, id: string, data: Kinds[K], updatedAt = Date.now()) {
  db.runSync(`INSERT INTO records (kind, id, data, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT (kind, id) DO UPDATE SET data = excluded.data, updated_at = MAX(excluded.updated_at, updated_at + 1), deleted = 0, dirty = 1`,
    kind, id, JSON.stringify(data), updatedAt);
  reload();
}
export function remove(kind: Kind, id: string) {
  db.runSync('UPDATE records SET deleted = 1, dirty = 1, updated_at = MAX(?, updated_at + 1) WHERE kind = ? AND id = ?', Date.now(), kind, id);
  reload();
}
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const setting = (id: string) => all('setting').get(id)?.value;
export const setSetting = (id: string, value: string) => put('setting', id, { value });
export const exportRows = () =>
  db.getAllSync<Row>('SELECT kind, id, data, updated_at, deleted FROM records WHERE deleted = 0 ORDER BY kind, id');

/** What this device knows of a record, even a deleted one. base is above 0 once the server has it. */
export const known = (kind: Kind, id: string) => db.getFirstSync<{ base: number; dirty: number }>('SELECT base, dirty FROM records WHERE kind = ? AND id = ?', kind, id);

/** Facts about this device only, never synced or exported. */
export const device = (key: string) => db.getFirstSync<{ value: string }>('SELECT value FROM device WHERE key = ?', key)?.value;
export function setDevice(key: string, value: string | null) {
  if (value === null) db.runSync('DELETE FROM device WHERE key = ?', key);
  else db.runSync('INSERT INTO device VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value);
}

/** Changes not sent yet, small enough for one request. */
export function unsent(): Change[] {
  const rows = db.getAllSync<Change>('SELECT kind, id, data, updated_at, deleted, base FROM records WHERE dirty = 1 ORDER BY rowid LIMIT 500');
  let size = 0;
  return rows.filter((r, i) => (size += r.data.length) < 300_000 || i === 0);
}
/** Takes in the server's answer. A change made here meanwhile stays: it is sent next, and the server picks the newest. */
export function receive(sent: Change[], kept: Stored[], news: Stored[], cursor: number) {
  let changed = 0;
  db.withTransactionSync(() => {
    const was = new Map(sent.map((r) => [`${r.kind} ${r.id}`, r]));
    for (const k of kept) {
      const s = was.get(`${k.kind} ${k.id}`);
      if (!s) continue;
      const same = s.data === k.data && s.deleted === k.deleted;
      const done = db.runSync('UPDATE records SET data = ?, updated_at = ?, deleted = ?, base = ?, dirty = 0 WHERE kind = ? AND id = ? AND updated_at = ? AND data = ? AND deleted = ?',
        k.data, k.updated_at, k.deleted, k.seq, k.kind, k.id, s.updated_at, s.data, s.deleted).changes;
      if (done && !same) changed++;
      // Edited again meanwhile: that edit was made on top of what the server has just accepted.
      if (!done && same) db.runSync('UPDATE records SET base = ? WHERE kind = ? AND id = ?', k.seq, k.kind, k.id);
    }
    for (const n of news) changed += db.runSync(`INSERT INTO records (kind, id, data, updated_at, deleted, base, dirty) VALUES (?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT (kind, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted, base = excluded.base
      WHERE records.dirty = 0`, n.kind, n.id, n.data, n.updated_at, n.deleted, n.seq).changes;
    setDevice('cursor', String(cursor));
  });
  if (changed) reload();
}

/** Erases every record from this device. Only for a browser that is signing out with everything backed up. */
export function forget() {
  db.withTransactionSync(() => { db.execSync('DELETE FROM records; DELETE FROM device;'); });
  reload();
}

/** Re-renders the caller whenever anything stored changes. */
export function useStore() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => version, () => version);
}

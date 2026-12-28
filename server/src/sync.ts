/** seq is the server's version number. A device sends back, as base, the version its edit was made on (0 for none). */
export type Row = { kind: string; id: string; data: string; updated_at: number; deleted: number; seq: number };
export type Change = Omit<Row, 'seq'> & { base: number };
/** now is the device's own clock when it sent this. */
export type Sent = { since: number; now: number; device: string; changes: Change[] };
export const PAGE = 500;
const KINDS = new Set(['habit', 'mark', 'todo', 'entry', 'note', 'setting', 'spend', 'category', 'account', 'week']);

function isChange(r: unknown): r is Change {
  const x = r as Change;
  if (!x || typeof x !== 'object' || !KINDS.has(x.kind) || typeof x.id !== 'string' || !x.id || x.id.length > 200) return false;
  if (typeof x.data !== 'string' || x.data.length > 700_000 || !Number.isSafeInteger(x.updated_at) || x.updated_at < 0 || (x.deleted !== 0 && x.deleted !== 1) || !Number.isSafeInteger(x.base) || x.base < 0) return false;
  try { const d = JSON.parse(x.data); return !!d && typeof d === 'object'; } catch { return false; }
}
export function parse(body: unknown): Sent | null {
  const b = body as Sent;
  if (!b || !Number.isSafeInteger(b.since) || b.since < 0 || !Number.isSafeInteger(b.now) || typeof b.device !== 'string' || !/^[\w-]{1,64}$/.test(b.device) || !Array.isArray(b.changes) || b.changes.length > PAGE || !b.changes.every(isChange)) return null;
  return b;
}

/**
 * Stores the changes, then returns what the device lacks, plus the kept version of everything it sent.
 * An edit made on top of the stored version always counts, and so does a device's own later edit.
 * So does its next edit when the reply to the last one was lost: both were made on the same version.
 * A copy of something the device already sent never counts.
 * Clocks only decide between two devices that changed the same thing without seeing each other's change.
 */
export async function sync(db: D1Database, user: string, { since, now, device, changes }: Sent) {
  // Times are moved onto the server's clock, so a device whose clock is wrong is neither favoured nor ignored.
  const server = Date.now(), late = server - now, path = `$."${device}"`;
  const sent = JSON.stringify(changes), columns = 'kind, id, data, updated_at, deleted, seq';
  const results = await db.batch<Row>([
    db.prepare(`INSERT INTO records (user_id, kind, id, data, updated_at, deleted, seq, device, seen, base, made)
      SELECT ?1, c.kind, c.id, c.data, c.time, c.deleted, (SELECT COALESCE(MAX(seq), 0) FROM records) + c.key + 1, ?5, '{}', c.base, c.made
      FROM (SELECT key, value ->> 'kind' kind, value ->> 'id' id, value ->> 'data' data, value ->> 'deleted' deleted, value ->> 'base' base, value ->> 'updated_at' made,
          CASE WHEN value ->> 'updated_at' < 1e12 THEN value ->> 'updated_at' ELSE MIN((value ->> 'updated_at') + ?4, ?3) END time
        FROM json_each(?2)) c
      LEFT JOIN records r ON r.user_id = ?1 AND r.kind = c.kind AND r.id = c.id
      WHERE r.id IS NULL OR r.seq = c.base
        OR (r.device = ?5 AND r.base = c.base AND c.made > r.made)
        OR (c.made > COALESCE(r.seen ->> ?6, -1) AND (r.device = ?5 OR c.time > r.updated_at))
      ON CONFLICT (user_id, kind, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted,
        seq = excluded.seq, device = excluded.device, base = excluded.base, made = excluded.made`).bind(user, sent, server, late, device, path),
    // Remember what each device has sent, accepted or not, so a copy that arrives late is ignored.
    db.prepare(`UPDATE records SET seen = json_set(seen, ?3, MAX(COALESCE(seen ->> ?3, -1), c.made))
      FROM (SELECT value ->> 'kind' kind, value ->> 'id' id, value ->> 'updated_at' made FROM json_each(?2)) c
      WHERE records.user_id = ?1 AND records.kind = c.kind AND records.id = c.id`).bind(user, sent, path),
    db.prepare(`SELECT ${columns} FROM records WHERE user_id = ?1 AND (kind, id) IN (SELECT value ->> 'kind', value ->> 'id' FROM json_each(?2))`).bind(user, sent),
    db.prepare(`SELECT ${columns} FROM records WHERE user_id = ?1 AND seq > ?2 ORDER BY seq LIMIT ${PAGE}`).bind(user, since),
  ]);
  // Back onto the device's clock, so it compares like with like.
  const local = (r: Row): Row => ({ ...r, updated_at: r.updated_at < 1e12 ? r.updated_at : r.updated_at - late });
  const news = results[3].results;
  return { kept: results[2].results.map(local), rows: news.map(local), cursor: news.at(-1)?.seq ?? since, more: news.length === PAGE };
}

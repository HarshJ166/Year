import { ACCOUNTS, CATEGORIES, effect, withDefaults } from './money.ts';

export const MOODS = ['Heavy', 'Low', 'Okay', 'Good', 'Light'];
export type ExportRow = { kind: string; id: string; data: string; updated_at: number };
const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

/** Every record as one spreadsheet file. The last column holds the full record, so nothing is lost. */
export function toCsv(rows: ExportRow[]): string {
  const names = new Map(rows.filter((r) => r.kind === 'habit').map((r) => [r.id, JSON.parse(r.data).name as string]));
  const stored = (kind: string) => new Map(rows.filter((r) => r.kind === kind).map((r) => [r.id, JSON.parse(r.data)]));
  const nameIn = (list: { id: string; name: string }[], id: string) => list.find((x) => x.id === id)?.name ?? '';
  const categories = withDefaults(CATEGORIES, stored('category')), accounts = withDefaults(ACCOUNTS, stored('account'));
  const line = (r: ExportRow) => {
    const d = JSON.parse(r.data);
    if (r.kind === 'mark') { const at = r.id.lastIndexOf('|'); return [r.kind, r.id.slice(at + 1), names.get(r.id.slice(0, at)), d.state]; }
    if (r.kind === 'habit') return [r.kind, d.start, d.name, d.end ? `ended ${d.end}` : 'active'];
    if (r.kind === 'todo') return [r.kind, d.day, d.title, d.done ? 'done' : 'open'];
    if (r.kind === 'entry') return [r.kind, r.id, d.mood === null ? '' : MOODS[d.mood], d.text];
    if (r.kind === 'week') return [r.kind, r.id, d.title, [d.cameUp, d.helped, d.next].filter(Boolean).join(' ')];
    if (r.kind === 'note') return [r.kind, d.day, '', d.text];
    // Rupees, as they count towards spending: refunds are negative and own transfers are 0.
    if (r.kind === 'spend') return [r.kind, d.day, d.shop, [d.kind, nameIn(categories, d.category), nameIn(accounts, d.account)].filter(Boolean).join(', '), (effect(d) / 100).toFixed(2)];
    if (r.kind === 'category') return [r.kind, '', d.name, d.gone ? 'removed' : d.fixed ? 'monthly bill limit' : 'monthly limit', (d.limit / 100).toFixed(2)];
    if (r.kind === 'account') return [r.kind, '', d.name, d.gone ? 'removed' : ''];
    return [r.kind, '', r.id, d.value];
  };
  // The BOM makes Excel read ₹ and other non-English text correctly.
  return '\ufeff' + [['type', 'date', 'name', 'detail', 'amount', 'id', 'record'], ...rows.map((r) => { const [a, b, c, d, e = ''] = line(r); return [a, b, c, d, e, r.id, r.data]; })]
    .map((l) => l.map(cell).join(',')).join('\r\n');
}

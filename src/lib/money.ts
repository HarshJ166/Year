import { clock } from './clock.ts';
import { addDays, dateOf, dayOfYear, longDate } from './days.ts';

export type Spend = {
  kind: 'expense' | 'refund' | 'transfer';
  /** Whole paise, always positive. */
  amount: number;
  /** Ids. An own transfer has no category. */
  category: string;
  account: string;
  shop: string;
  /** Local day and time: 'YYYY-MM-DD' and 'HH:MM'. */
  day: string;
  time: string;
  /** The bank's or UPI payment number, if known. */
  ref: string;
  /** The bank as written on the receipt, so the same one picks the same account next time. */
  from?: string;
};
/** Monthly limit in paise. Fixed categories, such as bills, stay out of the daily figure. */
export type Category = { name: string; limit: number; fixed: boolean; gone?: boolean };
/** Gone means removed by the user: hidden from choices, but still named on past spending. */
export type Account = { name: string; gone?: boolean };
export type Id<T> = T & { id: string };

// These exist without being stored, so two devices can never create them twice.
export const CATEGORIES: Id<Category>[] = ['Bills', 'Groceries', 'Eating out', 'Travel', 'Shopping', 'Health']
  .map((name, i) => ({ id: `c${i}`, name, limit: 0, fixed: i === 0 }));
export const ACCOUNTS: Id<Account>[] = ['Savings', 'Card', 'Cash'].map((name, i) => ({ id: `a${i}`, name }));
export const withDefaults = <T>(defaults: Id<T>[], stored: Map<string, T>): Id<T>[] => [
  ...defaults.map((d) => ({ ...d, ...stored.get(d.id) })),
  ...[...stored].filter(([id]) => !defaults.some((d) => d.id === id)).map(([id, x]) => ({ ...x, id })).sort((a, b) => a.id.localeCompare(b.id)),
];

/** '₹1,24,999.50' to 12499950. Null for anything that is not a clear positive amount. */
export function toPaise(text: string): number | null {
  let t = text.trim().replace(/^(₹|rs\.?|inr)\s*/i, '');
  // Commas must group the way ₹1,24,999 does, so '12,50' is never read as 1250.
  if (/^\d{1,3}(,\d{2,3})*,\d{3}(\.\d*)?$/.test(t)) t = t.replace(/,/g, '');
  if (!/^(\d{1,9}(\.\d{0,2})?|\.\d{1,2})$/.test(t)) return null;
  const [r, p = ''] = t.split('.');
  return Number(r || 0) * 100 + Number(p.padEnd(2, '0')) || null;
}
/** Indian grouping. Paise show only when there are some. */
export function rupees(paise: number): string {
  const a = Math.abs(paise), p = a % 100, r = String(Math.floor(a / 100));
  const head = r.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  return `${paise < 0 ? '-' : ''}₹${head ? head + ',' : ''}${r.slice(-3)}${p ? '.' + String(p).padStart(2, '0') : ''}`;
}
/** What it adds to spending: refunds take away, own transfers count for nothing. */
export const effect = (s: Spend) => (s.kind === 'expense' ? s.amount : s.kind === 'refund' ? -s.amount : 0);

export const monthLength = (day: string) => {
  const y = +day.slice(0, 4), m = +day.slice(5, 7);
  return m === 12 ? 31 : dayOfYear(`${y}-${String(m + 1).padStart(2, '0')}-01`) - dayOfYear(`${day.slice(0, 7)}-01`);
};

export function monthSummary(spends: Spend[], categories: Id<Category>[], today: string) {
  const mine = spends.filter((s) => s.day.slice(0, 7) === today.slice(0, 7));
  const sum = (list: Spend[]) => list.reduce((n, s) => n + effect(s), 0);
  const fixed = new Set(categories.filter((c) => c.fixed).map((c) => c.id));
  const daily = mine.filter((s) => !fixed.has(s.category));
  const date = +today.slice(8), length = monthLength(today);
  const limit = categories.filter((c) => !c.fixed).reduce((n, c) => n + c.limit, 0);
  const spent = sum(daily), left = limit - spent, after = length - date, spentToday = sum(daily.filter((s) => s.day === today));
  const accounts = new Map<string, number>();
  for (const s of mine) if (effect(s)) accounts.set(s.account, (accounts.get(s.account) ?? 0) + effect(s));
  return {
    limit, spent, left,
    /** What you can spend each day, today included. If today is already past that, for each day after it. On the last day, all that is left. */
    perDay: Math.max(0, Math.floor(after ? Math.min((left + spentToday) / (after + 1), left / after) : left)),
    average: Math.round(spent / date),
    byCategory: categories.map((c) => ({ ...c, spent: sum(mine.filter((s) => s.category === c.id)) })),
    accounts: [...accounts].sort((a, b) => b[1] - a[1]),
    /** Running total at the end of each day so far, for the chart. */
    running: Array.from({ length: date }, (_, i) => sum(daily.filter((s) => +s.day.slice(8) <= i + 1))),
    length,
  };
}

export const whenText = (s: Spend, now: Date) => {
  const today = dateOf(now);
  return `${s.day === today ? 'Today' : s.day === addDays(today, -1) ? 'Yesterday' : longDate(s.day)}, ${clock(s.time)}`;
};

export const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** The same payment number, or the same shop, amount and minute. */
export const findDuplicate = <S extends Spend>(s: Spend, others: S[]): S | undefined =>
  others.find((o) => ((!!norm(s.ref) && norm(s.ref) === norm(o.ref))
    || (s.amount === o.amount && s.kind === o.kind && s.day === o.day && s.time === o.time && norm(s.shop) === norm(o.shop))));

/** The highest alert level (80 or 100) that this spending has reached, or 0. */
export const alertLevel = (spent: number, limit: number): 0 | 80 | 100 =>
  limit <= 0 ? 0 : spent >= limit ? 100 : spent * 100 >= limit * 80 ? 80 : 0;
/** What to tell the user about each budget. Paying a fixed bill in full is the plan, so only going over it counts. */
export const alerts = (spends: Spend[], categories: Id<Category>[], today: string) =>
  monthSummary(spends, categories, today).byCategory.flatMap((c) => {
    const level = c.fixed ? (c.limit > 0 && c.spent > c.limit ? 100 : 0) : alertLevel(c.spent, c.limit);
    return level ? [{ ...c, level }] : [];
  });

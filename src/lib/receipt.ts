import { addDays } from './days.ts';
import { norm, rupees, toPaise, type Account, type Category, type Id, type Spend } from './money.ts';

/** What the server read off a screenshot. Every field may be empty or wrong, so nothing here is trusted as it is. */
export type Receipt = Record<'status' | 'amount' | 'to' | 'from' | 'account' | 'ref' | 'date' | 'time' | 'category', string>;
export type Draft = { spend: Spend; text: string; note: string; when: boolean };


export const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const realDay = (d: string) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

/** Turns a reading into a form to check. Your own earlier choices for the same shop and bank win over the reader's guess. */
export function draftFrom(r: Receipt, my: { spends: Spend[]; categories: Id<Category>[]; accounts: Id<Account>[]; today: string; now: string }): Draft {
  const cats = my.categories.filter((c) => !c.gone), accs = my.accounts.filter((a) => !a.gone), past = [...my.spends].reverse();
  const status = r.status.toLowerCase(), incoming = status === 'refund' || status === 'received';
  const own = !!norm(r.to) && norm(r.to) === norm(r.from);
  const kind = own ? 'transfer' : incoming ? 'refund' : 'expense';
  const shop = own ? '' : ((incoming ? r.from || r.to : r.to) || '').trim();
  const amount = toPaise(r.amount) ?? 0, from = r.account.trim();

  const dayOk = realDay(r.date) && r.date <= my.today && r.date >= addDays(my.today, -400), timeOk = isTime(r.time) && !(r.date === my.today && r.time > my.now);
  const day = dayOk ? r.date : my.today, time = timeOk ? r.time : my.now;

  const before = shop ? past.find((s) => s.category && norm(s.shop) === norm(shop))?.category : undefined;
  const category = kind === 'transfer' ? '' : (cats.find((c) => c.id === before) ?? cats.find((c) => norm(c.name) === norm(r.category)))?.id ?? '';
  const digits = from.match(/\d{3,}\D*$/)?.[0].replace(/\D/g, '').slice(-4);
  const same = from ? past.find((s) => s.from && norm(s.from) === norm(from))?.account : undefined;
  const known = accs.find((a) => a.id === same) ?? (digits ? accs.find((a) => a.name.includes(digits)) : undefined);
  const account = (known ?? accs.find((a) => a.id === past[0]?.account) ?? accs[0])?.id ?? '';

  const unread = [amount ? '' : 'the amount', dayOk ? '' : 'the date', timeOk ? '' : 'the time', known || from ? '' : 'the account'].filter(Boolean);
  const list = unread.length > 1 ? `${unread.slice(0, -1).join(', ')} or ${unread.at(-1)}` : unread[0];
  const note = status === 'not_a_payment' ? 'This doesn’t look like a payment, so check everything.' : [
    status === 'failed' || status === 'pending' ? `This payment looks ${status}. Save it only if the money left your account.`
      : status === 'received' && !own ? 'It looks like money you received, so it’s set as a refund.'
      : ['paid', 'refund', 'received'].includes(status) ? '' : 'We couldn’t tell whether this payment went through. Save it only if the money left your account.',
    list ? `We couldn’t read ${list}, so check ${unread.length > 1 ? 'those' : 'it'}.` : '',
    from && !known ? `It was ${kind === 'refund' ? 'paid into' : 'paid from'} ${from}. Pick that account once and it’s remembered.` : '',
  ].filter(Boolean).join(' ');
  return {
    spend: { kind, amount, category, account, shop, day, time, ref: r.ref.trim(), ...(from && { from }) },
    text: amount ? rupees(amount).slice(1) : '', note, when: !dayOk || !timeOk,
  };
}

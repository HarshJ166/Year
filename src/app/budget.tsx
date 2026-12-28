import { useRef, useState } from 'react';
import { Pressable, TextInput, View, type TextInputInstance } from 'react-native';
import { Plus, X } from '../ui/icons.js';
import { newId, put } from '../db.ts';
import { rupees, toPaise } from '../lib/money.ts';
import { accounts, categories } from '../moneyStore.ts';
import { useTheme } from '../theme.ts';
import { Back, Button, Field, IconButton, Screen, T, grow, leave, useInput } from '../ui';

type Line = { id: string; group: 'daily' | 'fixed' | 'account'; name: string; limit: string; gone: boolean };
const load = (): Line[] => [
  ...categories().filter((x) => !x.gone).map((x): Line => ({ id: x.id, group: x.fixed ? 'fixed' : 'daily', name: x.name, limit: x.limit ? rupees(x.limit).slice(1) : '', gone: false })),
  ...accounts().filter((x) => !x.gone).map((x): Line => ({ id: x.id, group: 'account', name: x.name, limit: '', gone: false })),
];
/** Empty or 0 means no limit. Null means it can't be read. */
const limitOf = (l: Line) => (/^[₹\s0.]*$/.test(l.limit) ? 0 : toPaise(l.limit));

export default function Budget() {
  const c = useTheme(), input = useInput(), [was] = useState(load), [lines, setLines] = useState(was), [added, setAdded] = useState('');
  const set = (id: string, o: Partial<Line>) => setLines((all) => all.map((l) => (l.id === id ? { ...l, ...o } : l)));
  const add = (group: Line['group']) => { const id = newId(); setAdded(id); setLines((all) => [...all, { id, group, name: '', limit: '', gone: false }]); };
  const on = lines.filter((l) => !l.gone), named = on.filter((l) => l.name.trim());
  const total = on.filter((l) => l.group === 'daily').reduce((n, l) => n + (limitOf(l) ?? 0), 0), bills = on.filter((l) => l.group === 'fixed').reduce((n, l) => n + (limitOf(l) ?? 0), 0);
  const unread = on.some((l) => limitOf(l) === null), nameless = on.some((l) => !l.name.trim() && (l.limit || was.some((w) => w.id === l.id)));
  const missing = !named.some((l) => l.group === 'account') ? 'Keep at least one account.' : !named.some((l) => l.group !== 'account') ? 'Keep at least one category.' : '';
  const problem = unread ? 'One of the limits isn’t a clear amount.' : nameless ? 'Give every line a name.' : missing;
  // Next goes from a name to its own limit, from a limit to the next limit, and from an account to the next account.
  const boxes = useRef<Record<string, TextInputInstance | null>>({});
  const rows = (['daily', 'fixed', 'account'] as const).flatMap((g) => on.filter((l) => l.group === g));
  const then = (l: Line, from: 'name' | 'limit') => {
    const after = rows.slice(rows.indexOf(l) + 1).find((x) => (x.group === 'account') === (l.group === 'account'));
    const key = from === 'name' && l.group !== 'account' ? `${l.id} limit` : after && `${after.id} ${from}`;
    return { ref: (x: TextInputInstance | null) => { boxes.current[`${l.id} ${from}`] = x; }, returnKeyType: key ? 'next' : 'done', submitBehavior: key ? 'submit' : 'blurAndSubmit', onSubmitEditing: () => { if (key) boxes.current[key]?.focus(); } } as const;
  };
  const save = () => {
    for (const l of lines) {
      const old = was.find((w) => w.id === l.id), name = l.name.trim();
      // Only what changed is saved, so a change made on another device meanwhile stays.
      if (old ? old.name === name && old.limit === l.limit && old.gone === l.gone : l.gone || !name) continue;
      const kept = name || old!.name, gone = l.gone ? { gone: true } : null;
      if (l.group === 'account') put('account', l.id, { name: kept, ...gone });
      else put('category', l.id, { name: kept, limit: l.gone ? 0 : limitOf(l)!, fixed: l.group === 'fixed', ...gone });
    }
    leave();
  };
  const section = (group: Line['group'], title: string, note: string, more: string, example: string) => (
    <View>
      <Field label={title} style={{ marginBottom: 2 }} />
      <T kind="small" soft style={{ marginBottom: 10 }}>{note}</T>
      {on.filter((l) => l.group === group).map((l) => (
        <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <TextInput {...then(l, 'name')} aria-label={`${title}, name`} value={l.name} onChangeText={(name) => set(l.id, { name })} maxLength={24} autoFocus={l.id === added} placeholder={example} placeholderTextColor={c.soft} style={[input, grow, { minHeight: 48, paddingHorizontal: 12 }]} />
          {group === 'account' ? null : <TextInput {...then(l, 'limit')} aria-label={`Monthly limit for ${l.name || 'this'} in ₹`} value={l.limit} onChangeText={(limit) => set(l.id, { limit })} keyboardType="decimal-pad" inputMode="decimal" maxLength={14}
            placeholder="₹ a month" placeholderTextColor={c.soft} style={[input, { width: 104, minHeight: 48, paddingHorizontal: 10, textAlign: 'right', borderColor: limitOf(l) === null ? c.ink : c.edge, borderWidth: limitOf(l) === null ? 2 : 1 }]} />}
          <IconButton label={`Remove ${l.name || 'this line'}`} onPress={() => set(l.id, { gone: true })} style={{ marginRight: -12 }}><X size={18} color={c.soft} /></IconButton>
        </View>
      ))}
      <Pressable role="button" onPress={() => add(group)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start' }}>
        <Plus size={18} color={c.ink} /><T kind="label">{more}</T>
      </Pressable>
    </View>
  );
  return (
    <Screen footer={
      <>
        <T kind="label" role={problem ? 'alert' : 'status'} soft={!problem} style={{ marginBottom: 14 }}>{problem || `${rupees(total)} a month to spend, plus ${rupees(bills)} in bills.`}</T>
        <Button title="Save budget" disabled={!!problem} onPress={save} />
      </>
    }>
      <Back />
      <T kind="h1">Budget and accounts</T>
      <T soft style={{ marginTop: 8 }}>These limits repeat every month. Past spending keeps its name if you remove a line.</T>
      {section('daily', 'Daily spending', 'Leave a limit empty if you don’t want one.', 'Add a category', 'Gifts')}
      {section('fixed', 'Fixed bills', 'Rent, phone and the like. They stay out of your daily figure.', 'Add a bill', 'Rent')}
      {section('account', 'Accounts', 'A nickname is enough. Don’t put a full account number here.', 'Add an account', 'Salary account')}
    </Screen>
  );
}

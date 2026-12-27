import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { CaretLeft, CaretRight } from 'phosphor-react-native';
import { all, useStore } from '../db.ts';
import { MONTHS, addDays, dateOf, longDate } from '../lib/days.ts';
import { effect, monthLength, rupees, type Spend } from '../lib/money.ts';
import { accounts, categories, nameOf } from '../moneyStore.ts';
import { useTheme } from '../theme.ts';
import { Back, IconButton, Screen, T, grow, useToday } from '../ui';

export default function Spending() {
  useStore();
  const c = useTheme(), today = useToday(dateOf), [first, setFirst] = useState(`${today.slice(0, 7)}-01`);
  const list = [...all('spend')].filter(([, s]) => s.day.slice(0, 7) === first.slice(0, 7))
    .sort(([a, x], [b, y]) => `${y.day}${y.time}`.localeCompare(`${x.day}${x.time}`) || b.localeCompare(a));
  const days = [...new Set(list.map(([, s]) => s.day))], cats = categories(), accs = accounts();
  const move = (n: 1 | -1) => setFirst(n > 0 ? addDays(first, monthLength(first)) : `${addDays(first, -1).slice(0, 7)}-01`);
  const side = (s: Spend) => (s.kind === 'refund' ? `+${rupees(s.amount)}` : rupees(s.amount));
  return (
    <Screen>
      <Back />
      <T kind="h1">All spending</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -11, marginTop: 12 }}>
        <IconButton label="Month before" onPress={() => move(-1)}><CaretLeft size={20} color={c.ink} /></IconButton>
        <View style={grow}>
          <T kind="strong" role="status" style={{ textAlign: 'center' }}>{MONTHS[+first.slice(5, 7) - 1]} {first.slice(0, 4)}</T>
          <T kind="small" soft style={{ textAlign: 'center' }}>{rupees(list.reduce((n, [, s]) => n + effect(s), 0))} in all, bills included</T>
        </View>
        {first.slice(0, 7) < today.slice(0, 7) ? <IconButton label="Month after" onPress={() => move(1)}><CaretRight size={20} color={c.ink} /></IconButton> : <View style={{ width: 44 }} />}
      </View>
      {list.length ? null : <T soft style={{ marginTop: 24 }}>Nothing saved for this month.</T>}
      {days.map((day) => (
        <View key={day} style={{ marginTop: 20 }}>
          <T kind="label" soft>{longDate(day)}</T>
          {list.filter(([, s]) => s.day === day).map(([id, s]) => {
            const kind = s.kind === 'transfer' ? 'Own transfer' : nameOf(cats, s.category);
            return (
              <Pressable key={id} role="button" onPress={() => router.push({ pathname: '/spend', params: { id } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}>
                <View style={grow}>
                  <T numberOfLines={1}>{s.shop || kind}</T>
                  <T kind="small" soft>{[s.shop ? kind : '', s.kind === 'refund' ? (s.shop ? 'refund' : 'Refund') : '', nameOf(accs, s.account)].filter(Boolean).join(', ')}</T>
                </View>
                <T soft={s.kind === 'transfer'}>{side(s)}</T>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}

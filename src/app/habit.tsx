import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { all, newId, put, remove } from '../db.ts';
import { WEEKDAYS, addDays } from '../lib/days.ts';
import { editHabit, type Habit } from '../lib/habits.ts';
import { font, useTheme } from '../theme.ts';
import { Back, Button, Field, Screen, Segments, T, leave, useInput, useToday } from '../ui';

export default function EditHabit() {
  const { id } = useLocalSearchParams<{ id?: string }>(), old = id ? all('habit').get(id) : undefined;
  const c = useTheme(), input = useInput(), today = useToday();
  const [h, setH] = useState<Habit>(old ?? { id: newId(), name: '', mode: 'daily', days: 0b0010101, times: 3, ask: 'night', start: today, end: null });
  const [ending, setEnding] = useState(false);
  const set = (o: Partial<Habit>) => setH((x) => ({ ...x, ...o }));
  const rest = 7 - WEEKDAYS.filter((_, i) => h.days & (1 << i)).length;
  const ok = !!h.name.trim() && (h.mode !== 'days' || rest < 7);
  const chip = (key: string | number, label: string, name: string, on: boolean, role: 'checkbox' | 'radio', press: () => void) => (
    <Pressable key={key} role={role} aria-checked={on} aria-label={name} onPress={press}
      style={{ flex: 1, minHeight: 44, borderRadius: 14, borderWidth: 1, borderColor: on ? c.ink : c.edge, backgroundColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      <T kind="note" maxFontSizeMultiplier={1.2} style={{ fontFamily: font[500], color: on ? c.onInk : c.ink }}>{label}</T>
    </Pressable>
  );
  const end = () => {
    // A habit added today has no past days to keep.
    if (old!.start < today) put('habit', h.id, { ...old!, end: addDays(today, -1) });
    else remove('habit', h.id);
    leave();
  };
  return (
    <Screen footer={
      <>
        <Button title={old ? 'Save habit' : 'Add habit'} disabled={!ok} onPress={() => { const next = { ...h, name: h.name.trim() }; put('habit', h.id, old ? editHabit(old, next, today) : next); leave(); }} />
        {old ? <Button quiet title={ending ? 'Tap again to stop it. Past days stay.' : 'Stop this habit'} onPress={() => (ending ? end() : setEnding(true))} /> : null}
      </>
    }>
      <Back />
      <T kind="h1">{old ? 'Edit habit' : 'Add a habit'}</T>
      <Field label="What will you do?" />
      <TextInput aria-label="What will you do?" value={h.name} onChangeText={(name) => set({ name })} maxLength={80} autoFocus={!old} returnKeyType="done"
        placeholder="Strength training" placeholderTextColor={c.soft} style={input} />
      <Field label="How often?" />
      <Segments label="How often?" value={h.mode} onChange={(mode) => set({ mode })} options={[['daily', 'Every day'], ['days', 'Chosen days'], ['times', 'Times a week']]} />
      {h.mode === 'days' ? (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
          {WEEKDAYS.map((n, i) => chip(n, n[0], n, !!(h.days & (1 << i)), 'checkbox', () => set({ days: h.days ^ (1 << i) })))}
        </View>
      ) : h.mode === 'times' ? (
        <View role="radiogroup" style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
          {[1, 2, 3, 4, 5, 6].map((n) => chip(n, String(n), `${n} times a week`, n === h.times, 'radio', () => set({ times: n })))}
        </View>
      ) : null}
      <T kind="note" soft style={{ marginTop: 10 }}>
        {h.mode === 'daily' ? 'You can still skip a day when you need to.'
          : h.mode === 'times' ? `Any ${h.times} ${h.times === 1 ? 'day' : 'days'} in the week will do.`
          : rest === 7 ? 'Choose at least one day.' : rest === 0 ? 'That is every day.' : `${rest} rest ${rest === 1 ? 'day' : 'days'} a week, never counted as missed.`}
      </T>
      <Field label="When should we ask?" />
      <Segments label="When should we ask?" value={h.ask} onChange={(ask) => set({ ask })} options={[['night', 'Same day'], ['morning', 'Next morning']]} />
      <T kind="note" soft style={{ marginTop: 10 }}>{h.ask === 'night' ? 'Tick it any time, or at your night reminder.' : 'Best for sleep and anything that ends after midnight.'}</T>
    </Screen>
  );
}

import { useState } from 'react';
import { View } from 'react-native';
import { habits, mark, marks } from '../habitStore.ts';
import { addDays, longDate } from '../lib/days.ts';
import { active, due, markKey, type State } from '../lib/habits.ts';
import { Back, Button, Screen, Segments, T, leave, useToday } from '../ui';

export default function Yesterday() {
  const today = useToday(), old = marks();
  // Fixed when the screen opens, so answers can never land on another day if it is left open overnight.
  const [day] = useState(() => addDays(today, -1));
  const list = habits().filter((h) => due(h, day) || (h.mode === 'times' && active(h, day)) || old.has(markKey(h.id, day)));
  const [v, setV] = useState<Record<string, State | null>>(() => Object.fromEntries(list.map((h) => [h.id, old.get(markKey(h.id, day)) ?? null])));
  const save = () => {
    for (const h of list) if (v[h.id] && v[h.id] !== old.get(markKey(h.id, day))) mark(h.id, day, v[h.id]);
    leave();
  };
  return (
    <Screen footer={list.length ? (
      <>
        <Button title="Save changes" onPress={save} />
        <Button quiet title="Skip the whole day" onPress={() => setV(Object.fromEntries(list.map((h) => [h.id, 'skipped'])))} />
      </>
    ) : null}>
      <Back note={longDate(day)} />
      <T kind="h1">{day === addDays(today, -1) ? 'Yesterday' : longDate(day)}</T>
      <T soft style={{ marginTop: 10 }}>{list.length ? 'Skip rest days, travel or illness. Skipped days don’t count against you.' : 'You had no habits yesterday, so there is nothing to change.'}</T>
      {list.map((h) => (
        <View key={h.id} style={{ marginTop: 16, gap: 8 }}>
          <T kind="row">{h.name}</T>
          <Segments label={h.name} height={40} value={v[h.id]} onChange={(s) => setV({ ...v, [h.id]: s })}
            options={[['kept', 'Kept'], ['missed', 'Missed'], ['skipped', 'Skipped']]} />
        </View>
      ))}
    </Screen>
  );
}

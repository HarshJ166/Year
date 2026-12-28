import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { all, useStore } from '../db.ts';
import { MOODS } from '../lib/csv.ts';
import { addDays, longDate } from '../lib/days.ts';
import { weekName } from '../lib/week.ts';
import { useTheme } from '../theme.ts';
import { Back, Screen, Segments, T, useToday } from '../ui';

export default function Entries() {
  useStore();
  const c = useTheme(), yesterday = addDays(useToday(), -1), [show, setShow] = useState<'entries' | 'weeks' | 'notes'>('entries');
  const entries = [...all('entry')].filter(([, e]) => e.text.trim() || e.mood !== null).sort(([a], [b]) => b.localeCompare(a));
  const weeks = [...all('week')].sort(([a], [b]) => b.localeCompare(a));
  const notes = [...all('note')].reverse();
  const row = (key: string, title: string, side: string, text: string, press: () => void) => (
    <Pressable key={key} role="button" onPress={press} style={{ paddingVertical: 12, minHeight: 56, gap: 3, borderBottomWidth: 1, borderColor: c.line }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><T kind="strong">{title}</T><T kind="small" soft>{side}</T></View>
      {text ? <T kind="note" soft numberOfLines={2}>{text}</T> : null}
    </Pressable>
  );
  return (
    <Screen>
      <Back />
      <T kind="h1" style={{ marginBottom: 20 }}>Looking back</T>
      <Segments label="Show" value={show} onChange={setShow} options={[['entries', 'Journal'], ['weeks', 'Weekly'], ['notes', 'Notes']]} />
      <View style={{ marginTop: 12 }}>
        {show === 'entries' && !entries.some(([day]) => day === yesterday) ? row('y', 'Write about yesterday', '', longDate(yesterday), () => router.push({ pathname: '/entry', params: { day: yesterday } })) : null}
        {show === 'entries'
          ? entries.map(([day, e]) => row(day, longDate(day), e.mood === null ? '' : MOODS[e.mood], e.text, () => router.push({ pathname: '/entry', params: { day } })))
          : show === 'weeks'
          ? weeks.map(([monday, w]) => row(monday, weekName(monday), monday.slice(0, 4), w.risk ? 'A heavy week. Where to find support.' : w.title, () => router.push({ pathname: '/week', params: { week: monday } })))
          : notes.map(([id, n]) => row(id, n.text.split('\n')[0], longDate(n.day), n.text.split('\n').slice(1).join(' '), () => router.push({ pathname: '/add', params: { note: id } })))}
        {show === 'weeks' && !weeks.length ? <T soft style={{ marginTop: 8 }}>No weekly notes yet. Sign in from Profile and turn on “Include in weekly note” under an entry. The note comes on Monday.</T> : null}
        {show === 'notes' && !notes.length ? <T soft style={{ marginTop: 8 }}>No notes yet. Tap the plus button to write one.</T> : null}
      </View>
    </Screen>
  );
}

import { Linking, Pressable, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { all, known, remove, useStore } from '../db.ts';
import { MOODS } from '../lib/csv.ts';
import { addDays, WEEKDAYS } from '../lib/days.ts';
import { lastWeek, weekClosed, weekName } from '../lib/week.ts';
import { dark, useTheme } from '../theme.ts';
import { Back, Button, leave, Screen, T, useToday } from '../ui';

const call = (number: string) => Linking.openURL(`tel:${number}`).catch(console.warn);

/** Mood for each day, from this device's own entries. The best day stands out. */
function Moods({ monday }: { monday: string }) {
  const c = useTheme(), entries = all('entry');
  const moods = WEEKDAYS.map((_, i) => entries.get(addDays(monday, i))?.mood ?? null), best = Math.max(...moods.map((m) => m ?? -1));
  if (best < 0) return null;
  const said = moods.map((m, i) => (m === null ? '' : `${WEEKDAYS[i]} ${MOODS[m]}`)).filter(Boolean).join(', ');
  return (
    <View role="img" aria-label={`Mood by day: ${said}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 24 }}>
      {moods.map((m, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
          <View style={{ width: '100%', height: m === null ? 2 : 20 * (m + 1), borderRadius: 6, backgroundColor: m === null ? c.line : m === best ? c.ink : c === dark ? c.ramp[2] : c.ramp[1] }} />
          <T kind="tiny" soft maxFontSizeMultiplier={1.2}>{WEEKDAYS[i].slice(0, 3)}</T>
        </View>
      ))}
    </View>
  );
}

export default function WeekNote() {
  useStore();
  const c = useTheme(), today = useToday(), [sure, setSure] = useState(false);
  const { week } = useLocalSearchParams<{ week?: string }>(), monday = week ?? lastWeek(today);
  if (!/^\d{4}-\d\d-\d\d$/.test(monday)) return <Redirect href="/entries" />;
  const n = all('week').get(monday);
  const part = (label: string, text: string) => text ? (
    <View style={{ borderTopWidth: 1, borderColor: c.line, paddingVertical: 15, gap: 5 }}><T kind="label" soft>{label}</T><T kind="row" style={{ lineHeight: 24 }}>{text}</T></View>
  ) : null;
  const drop = () => { remove('week', monday); leave(); };
  return (
    <Screen footer={n?.risk ? (
      <>
        <Button title="Call Tele-MANAS on 14416" onPress={() => call('14416')} />
        <Button quiet title="In danger right now? Call 112" onPress={() => call('112')} />
      </>
    ) : undefined}>
      <Back note={monday.slice(0, 4)} />
      <T kind="strong" style={{ marginBottom: 8 }}>{weekName(monday)}</T>
      {!n ? (
        <>
          <T kind="h1">No note for this week</T>
          <T soft style={{ marginTop: 8 }}>{monday === lastWeek(today) && !weekClosed(monday, new Date(), !!known('week', monday)) ? 'If you’re signed in and included an entry, it should arrive by this evening.' : 'Notes are written on Mondays, when you’re signed in and have included an entry.'}</T>
          <Moods monday={monday} />
        </>
      ) : n.risk ? (
        <>
          <T kind="h1">This week sounded really heavy.</T>
          <T style={{ marginTop: 12, lineHeight: 24 }}>Something you wrote sounded like you might be thinking about hurting yourself, or not feeling safe. If that’s true, you don’t have to carry it alone.</T>
          <T style={{ marginTop: 12, lineHeight: 24 }}>Tele-MANAS is free, open day and night, and answers in many Indian languages. You can also tell one person you trust how this week has been.</T>
          <T kind="note" soft style={{ marginTop: 12 }}>If this got it wrong, that’s fine. There’s no analysis of this week.</T>
        </>
      ) : (
        <>
          <T kind="h1">{n.title}</T>
          <Moods monday={monday} />
          <View style={{ marginTop: 22 }}>
            {part('What came up', n.cameUp)}
            {part('What helped', n.helped)}
            {part('Try this week', n.next)}
          </View>
          <View style={{ flexGrow: 1 }} />
          <T kind="tiny" soft style={{ marginTop: 16 }}>Written by AI from the entries you included, so it can be wrong. A reflection, not a diagnosis. If things stay heavy, talk to someone you trust or call Tele-MANAS on 14416.</T>
        </>
      )}
      {n ? (
        <Pressable role="button" onPress={() => (sure ? drop() : setSure(true))} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', marginTop: 8 }}>
          <T kind="note" style={{ textDecorationLine: 'underline' }}>{sure ? 'Delete for good? Tap again' : 'Delete this note'}</T>
        </Pressable>
      ) : null}
    </Screen>
  );
}

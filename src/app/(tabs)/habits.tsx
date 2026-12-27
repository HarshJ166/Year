import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '../../db.ts';
import { habits, marks, openHabits } from '../../habitStore.ts';
import { MONTHS, dayOfYear, weekday } from '../../lib/days.ts';
import { yearDots, yearSummary } from '../../lib/habits.ts';
import { font, useTheme } from '../../theme.ts';
import { Dots, Screen, T, useToday } from '../../ui';

export default function Year() {
  useStore();
  const c = useTheme(), today = useToday(), m = marks(), mine = openHabits(today), [pick, setPick] = useState('all');
  const one = mine.find((h) => h.id === pick), shown = one ? [one] : habits();
  const dots = yearDots(shown, m, today), sum = yearSummary(shown, m, today), year = today.slice(0, 4);
  return (
    <Screen tab>
      <T kind="strong" role="heading" style={{ marginTop: 6, marginBottom: 6 }}>{one ? one.name : 'Days you kept most habits'}</T>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <T kind="big">{sum.kept}</T>
        <T kind="note" soft style={{ textAlign: 'right', paddingBottom: 6 }}>{`of ${sum.of} ${sum.of === 1 ? 'day' : 'days'} kept\n${sum.skipped} skipped`}</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 12, marginBottom: 14, borderBottomWidth: 1, borderColor: c.line }}
        contentContainerStyle={{ gap: 24 }} role="tablist">
        {[{ id: 'all', name: 'All' }, ...mine].map((h) => {
          const on = (one?.id ?? 'all') === h.id;
          return (
            <Pressable key={h.id} role="tab" aria-selected={on} onPress={() => setPick(h.id)}
              style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: 2, borderColor: on ? c.ink : 'transparent' }}>
              <T kind="note" style={{ color: on ? c.ink : c.soft, fontFamily: font[on ? 500 : 400] }}>{h.name}</T>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 }}>
        {MONTHS.map((name, i) => {
          const first = `${year}-${String(i + 1).padStart(2, '0')}-01`, from = dayOfYear(first) - 1;
          const to = i === 11 ? dots.length : dayOfYear(`${year}-${String(i + 2).padStart(2, '0')}-01`) - 1;
          const now = first.slice(0, 7) === today.slice(0, 7);
          return (
            <View key={name} style={{ width: '29%' }}>
              <T kind="tiny" soft={!now} numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ marginBottom: 6, fontFamily: font[now ? 600 : 400] }}>{name}</T>
              <Dots dots={dots.slice(from, to)} cols={7} size={10} gapX={4.6} gapY={4.6} offset={weekday(first)} label={`${name}, one dot for each day`} />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, marginTop: 'auto', paddingTop: 14, paddingRight: 66 }}>
        <Key size={11} color={c.ramp[4]} text="Kept" />
        <Key size={6} color={c.ramp[2]} text="Skipped" />
        <View style={{ flex: 1 }} />
        {one ? <Link text="Edit" onPress={() => router.push({ pathname: '/habit', params: { id: one.id } })} /> : null}
        <Link text="Add a habit" onPress={() => router.push('/habit')} />
      </View>
    </Screen>
  );
}
function Key({ size, color, text }: { size: number; color: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
      <T kind="tiny" soft>{text}</T>
    </View>
  );
}
function Link({ text, onPress }: { text: string; onPress: () => void }) {
  return <Pressable role="button" onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}><T kind="label" style={{ textDecorationLine: 'underline' }}>{text}</T></Pressable>;
}

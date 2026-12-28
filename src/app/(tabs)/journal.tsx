import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { CaretRight, ClockCounterClockwise } from '../../ui/icons.js';
import { all, useStore } from '../../db.ts';
import { longDate } from '../../lib/days.ts';
import { lastWeek, weekName } from '../../lib/week.ts';
import { useTheme } from '../../theme.ts';
import { IconButton, T, useToday } from '../../ui';
import { EntryEditor } from '../../ui/EntryEditor.tsx';

export default function Journal() {
  useStore();
  const c = useTheme(), today = useToday(), week = lastWeek(today);
  return (
    <EntryEditor key={today} day={today} tab title="How was today?" header={<>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -4, marginRight: -11, marginBottom: 6 }}>
        <T kind="strong">{longDate(today)}</T>
        <IconButton label="Earlier entries and notes" onPress={() => router.push('/entries')}><ClockCounterClockwise size={22} color={c.ink} /></IconButton>
      </View>
      {all('week').has(week) ? (
        <Pressable role="button" onPress={() => router.push('/week')} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line, marginBottom: 18 }}>
          <T>{`Your week, ${weekName(week)}`}</T><CaretRight size={18} color={c.ink} />
        </Pressable>
      ) : null}
    </>} />
  );
}

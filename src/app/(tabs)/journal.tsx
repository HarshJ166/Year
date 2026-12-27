import { View } from 'react-native';
import { router } from 'expo-router';
import { ClockCounterClockwise } from 'phosphor-react-native';
import { longDate } from '../../lib/days.ts';
import { useTheme } from '../../theme.ts';
import { IconButton, T, useToday } from '../../ui';
import { EntryEditor } from '../../ui/EntryEditor.tsx';

export default function Journal() {
  const c = useTheme(), today = useToday();
  return (
    <EntryEditor key={today} day={today} tab title="How was today?" header={
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -4, marginRight: -11, marginBottom: 6 }}>
        <T kind="strong">{longDate(today)}</T>
        <IconButton label="Earlier entries and notes" onPress={() => router.push('/entries')}><ClockCounterClockwise size={22} color={c.ink} /></IconButton>
      </View>
    } />
  );
}

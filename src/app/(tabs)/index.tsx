import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { CaretLeft, Moon } from 'phosphor-react-native';
import { all, put, setSetting, setting, useStore } from '../../db.ts';
import { activeHabits, habits, mark, marks, openHabits } from '../../habitStore.ts';
import { addDays, dayOfYear, longDate, yearLength } from '../../lib/days.ts';
import { markKey, thisWeek, todayList, total, unanswered, yearDots } from '../../lib/habits.ts';
import { useStatus } from '../../reminders.ts';
import { useSyncState } from '../../sync.ts';
import { useTheme } from '../../theme.ts';
import { Button, CheckRow, Dots, IconButton, Screen, Segments, T, TodoRow, grow, useToday } from '../../ui';

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

export default function Today() {
  useStore();
  const c = useTheme(), today = useToday(), { st } = useStatus(), { ended } = useSyncState(), m = marks(), mine = activeHabits(today);
  const { list, left } = todayList(mine, m, today), asks = unanswered(habits(), m, today), yesterday = addDays(today, -1);
  const year = +today.slice(0, 4), n = dayOfYear(today), toGo = yearLength(year) - n;
  const todos = [...all('todo')].filter(([, t]) => !t.done || t.day === today);
  return (
    <Screen tab>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -13, marginTop: -4 }}>
        <IconButton label="Edit yesterday" onPress={() => router.push('/yesterday')}><CaretLeft size={19} color={c.ink} /></IconButton>
        <T kind="strong" role="heading" style={{ flex: 1 }}>{longDate(today)}</T>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <T kind="big">{n}</T>
        <T kind="note" soft style={{ textAlign: 'right', paddingBottom: 6 }}>{`${n === 1 ? 'day' : 'days'} into ${year}\n${toGo} to go`}</T>
      </View>
      <View style={{ marginTop: 12, marginBottom: 16 }}>
        <Dots dots={yearDots(habits(), m, today)} cols={25} size={9} gapX={4.875} gapY={4}
          label={`The year in dots. Today is day ${n}. Darker dots are days with more habits done, and small dots are skipped days.`} />
      </View>

      {st && !st.allowed && setting('reminders.hidden') !== '1' ? (
        <View style={{ borderWidth: 1, borderColor: c.edge, borderRadius: 14, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4, marginBottom: 16 }}>
          <T kind="note">Reminders are off, so nothing will prompt you in the morning or at night.</T>
          <View style={{ flexDirection: 'row', gap: 24 }}>
            {([['Turn on', () => router.push('/reminders')], ['Not now', () => setSetting('reminders.hidden', '1')]] as const).map(([t, press]) => (
              <Pressable key={t} role="button" onPress={press} style={{ minHeight: 44, justifyContent: 'center' }}><T kind="label" style={{ textDecorationLine: 'underline' }}>{t}</T></Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {ended ? (
        <Pressable role="button" onPress={() => router.navigate('/profile')} style={{ borderWidth: 1, borderColor: c.edge, borderRadius: 14, padding: 14, marginBottom: 16 }}>
          <T kind="note">Backup has stopped because you were signed out. Your data is safe here. <T kind="label" style={{ textDecorationLine: 'underline' }}>Sign in again</T></T>
        </Pressable>
      ) : null}
      {asks.length ? <T kind="label" soft style={{ marginBottom: 6 }}>Last night</T> : null}
      {asks.map((h) => (
        <View key={h.id} style={{ marginBottom: 16, gap: 8 }}>
          <T kind="row">{h.name}</T>
          <Segments label={`${h.name}, last night`} value={null} onChange={(v) => mark(h.id, yesterday, v)}
            options={[['kept', 'Kept'], ['missed', 'Missed'], ['skipped', 'Skipped']]} />
        </View>
      ))}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T kind="label" soft>Habits</T>
        {list.length ? <T kind="small" soft>{left ? `${left} left today` : 'All done today'}</T> : null}
      </View>
      {list.map((h) => {
        if (h.ask === 'morning') return (
          <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 49, borderBottomWidth: 1, borderColor: c.line }}>
            <T kind="row" style={grow}>{h.name}</T>
            <T kind="small" soft>Asked tomorrow</T>
            <View style={{ width: 28, alignItems: 'center' }}><Moon size={20} color={c.soft} /></View>
          </View>
        );
        const state = m.get(markKey(h.id, today)), on = state === 'kept';
        const note = state === 'skipped' ? 'Skipped' : h.mode === 'times' ? `${thisWeek(h, m, today)} of ${h.times} this week` : days(total(h, m, today));
        return <CheckRow key={h.id} line title={h.name} note={note} on={on} onPress={() => mark(h.id, today, on ? null : 'kept')} />;
      })}
      {mine.length === 0 && openHabits(today).length ? (
        <T soft style={{ marginTop: 6 }}>{`Your habits start on ${longDate(openHabits(today)[0].start)}. If the phone’s date was wrong, open each one in Habits and save it to start today.`}</T>
      ) : mine.length === 0 ? (
        <View style={{ marginTop: 8, gap: 14 }}>
          <T soft>Pick one small thing you want to do most days.</T>
          <Button title="Add a habit" onPress={() => router.push('/habit')} />
        </View>
      ) : list.length === 0 ? <T soft style={{ marginTop: 6 }}>Nothing planned today. Rest days never count as missed.</T> : null}
      {mine.length > 0 && m.size === 0 ? (
        <T kind="row" style={{ marginTop: 18, lineHeight: 25 }}>Tick your first habit when it’s done. Miss a day and you carry on the next one. Nothing resets.</T>
      ) : null}

      {todos.length ? <T kind="label" soft style={{ marginTop: 18 }}>To do</T> : null}
      {todos.map(([id, t]) => (
        <TodoRow key={id} title={t.title} done={t.done} onToggle={() => put('todo', id, { ...t, done: !t.done, day: today })}
          onEdit={() => router.push({ pathname: '/add', params: { id } })} />
      ))}
    </Screen>
  );
}

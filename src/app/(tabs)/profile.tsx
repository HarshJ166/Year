import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Bell, Export, Fingerprint, GoogleLogo, SignOut, SlidersHorizontal, type Icon } from 'phosphor-react-native';
import { all, useStore } from '../../db.ts';
import { exportEverything } from '../../export.ts';
import { marks } from '../../habitStore.ts';
import { canLock, toggleLock, useLockOn } from '../../lock.ts';
import { clock, timeOf, useStatus } from '../../reminders.ts';
import { signIn, signOut, useSyncState } from '../../sync.ts';
import { useTheme } from '../../theme.ts';
import { Field, Screen, T, useToday } from '../../ui';

export default function Profile() {
  useStore();
  const c = useTheme(), today = useToday(), year = today.slice(0, 4), { st } = useStatus(), [failed, setFailed] = useState(false), locks = useLockOn(), [noLock, setNoLock] = useState(false);
  const { account, name, note } = useSyncState(), { error } = useLocalSearchParams<{ error?: string }>();
  const row = (title: string, note: string, Icon: Icon, press: () => void) => (
    <Pressable role="button" onPress={press} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 68, borderBottomWidth: 1, borderColor: c.line }}>
      <View style={{ flex: 1 }}><T>{title}</T><T kind="small" soft>{note}</T></View>
      <Icon size={22} color={c.ink} />
    </Pressable>
  );
  const top = { borderTopWidth: 1, borderColor: c.line };
  const numbers: [number, string][] = [
    [[...marks()].filter(([key, state]) => state === 'kept' && key.includes(`|${year}-`)).length, 'habits kept'],
    [[...all('entry').keys()].filter((day) => day.startsWith(year)).length, 'journal days'],
    [[...all('todo').values()].filter((t) => t.done && t.day.startsWith(year)).length, 'to-dos done'],
  ];
  return (
    <Screen tab>
      <T kind="h1" style={{ marginTop: 10 }}>{(account && name) || 'Your profile'}</T>
      <T soft style={{ marginTop: 4 }}>{account ?? 'Not signed in'}</T>

      <Field label={`${year} so far`} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {numbers.map(([n, what]) => (
          <View key={what} accessible aria-label={`${n} ${what}`} style={{ flex: 1 }}>
            <T kind="h1" role="none" numberOfLines={1} adjustsFontSizeToFit>{n}</T>
            <T kind="small" soft>{what}</T>
          </View>
        ))}
      </View>

      <Field label="Settings" />
      <View style={top}>
        {Platform.OS === 'web' ? null : row('Reminders', st && !st.allowed ? 'Off' : `${clock(timeOf('morning'))} and ${clock(timeOf('night'))}`, Bell, () => router.push('/reminders'))}
        {row('Budget and accounts', 'Monthly limits and where you pay from', SlidersHorizontal, () => router.push('/budget'))}
        {canLock ? row('Fingerprint lock', noLock ? 'First set a screen lock in your phone’s settings' : locks ? 'On. Locks after a minute away, and blocks screenshots' : 'Off', Fingerprint, () => toggleLock().then((ok) => setNoLock(!ok))) : null}
        {row('Export everything', 'One spreadsheet file', Export, () => { setFailed(false); exportEverything(today).catch(() => setFailed(true)); })}
        {account
          ? row('Sign out', note, SignOut, signOut)
          : row('Continue with Google', 'Backs up and syncs everything', GoogleLogo, signIn)}
      </View>
      {!account && (note || error) ? <T kind="note" role="alert" style={{ marginTop: 12 }}>{note || 'You weren’t signed in. This app only accepts its owner’s Google account.'}</T> : null}
      {failed ? <T kind="note" role="alert" style={{ marginTop: 12 }}>The file couldn’t be saved. Free up some space and try again.</T> : null}
      <T kind="small" soft style={{ marginTop: 12 }}>{account ? 'Everything is stored in your own Cloudflare account.' : 'Everything is stored only on this device for now. Export now and then to keep a copy.'}</T>
    </Screen>
  );
}

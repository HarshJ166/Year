import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { budgetAlerts } from '../budgetAlerts.ts';
import { opened, useStore } from '../db.ts';
import { seed } from '../habitStore.ts';
import { dayOf } from '../lib/days.ts';
import { weekReminder } from '../reminders.ts';
import { useLock } from '../lock.ts';
import { useSync, useSyncState } from '../sync.ts';
import { useTheme } from '../theme.ts';
import { Screen, T, useToday } from '../ui';
import { LockScreen } from '../ui/LockScreen.tsx';
import { refreshWidget } from '../widget/refresh';

SplashScreen.preventAutoHideAsync();
if (!opened) seed(dayOf(new Date()));

export default function Layout() {
  const c = useTheme(), closed = useLock() !== 'open', version = useStore(), today = useToday(), { account } = useSyncState();
  const [db, setDb] = useState<'loading' | 'ready' | 'failed'>(opened ? 'loading' : 'ready');
  useEffect(() => { opened?.then(() => { seed(dayOf(new Date())); setDb('ready'); }).catch(() => setDb('failed')); }, []);
  const [ready, failed] = useFonts({
    Parkinsans_400Regular: require('../../assets/fonts/Parkinsans_400Regular.ttf'),
    Parkinsans_500Medium: require('../../assets/fonts/Parkinsans_500Medium.ttf'),
    Parkinsans_600SemiBold: require('../../assets/fonts/Parkinsans_600SemiBold.ttf'),
  });
  useEffect(() => { if (ready || failed) SplashScreen.hideAsync(); }, [ready, failed]);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const url = r?.notification.request.content.data?.url;
      if (url === '/' || url === '/reminders' || url === '/money' || url === '/week') router.navigate(url);
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
  useSync(db === 'ready', version);
  useEffect(() => { const t = setTimeout(() => { refreshWidget(); budgetAlerts().catch(console.warn); weekReminder().catch(console.warn); }, 300); return () => clearTimeout(t); }, [version, today, account]);
  if (db === 'failed') return <Screen><T role="alert">Your data couldn’t be opened in this browser. Close other tabs with this app, then reload.</T></Screen>;
  if (db === 'loading' || (!ready && !failed)) return null;
  return (
    <>
      <StatusBar style="auto" />
      <View collapsable={false} style={{ flex: 1 }} aria-hidden={closed} importantForAccessibility={closed ? 'no-hide-descendants' : 'auto'}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
      </View>
      {closed ? <LockScreen /> : null}
    </>
  );
}

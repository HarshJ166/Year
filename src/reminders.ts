import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { all, device, setSetting, setting } from './db.ts';
import { clock, maybeLate } from './lib/clock.ts';
import { addDays, dayOf, weekStart } from './lib/days.ts';

export { clock };

const CHANNEL = 'reminders';
const native = Platform.OS === 'android';
export const TIMES = { morning: '08:00', night: '23:30' } as const;
export const timeOf = (which: keyof typeof TIMES) => setting(`reminder.${which}`) ?? TIMES[which];

if (native) Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

async function channel() {
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Daily reminders', importance: Notifications.AndroidImportance.HIGH });
}
export async function status() {
  if (!native) return { allowed: true, onTime: true, canAsk: false };
  const [a, b, c] = await Promise.all([Notifications.getPermissionsAsync(), Notifications.getExactAlarmPermissionsAsync(), Notifications.getNotificationChannelAsync(CHANNEL)]);
  // The channel can be switched off on its own, from the notification itself.
  const muted = c?.importance === Notifications.AndroidImportance.NONE;
  return { allowed: a.granted && !muted, onTime: b.granted, canAsk: a.canAskAgain && !muted };
}
/** Live permission state. Coming back from phone settings also puts the reminders back. */
export function useStatus() {
  const [st, setSt] = useState<Awaited<ReturnType<typeof status>> | null>(null);
  const check = () => schedule().then(status).then((now) => {
    setSt(now);
    // Once they work, a later block should be mentioned again.
    if (native && now.allowed && setting('reminders.hidden') === '1') setSetting('reminders.hidden', '0');
  }).catch(console.warn);
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => sub.remove();
  }, []);
  return { st, check };
}
/** Sets both daily reminders again. Safe to call on every launch: the fixed ids replace the old ones. */
export async function schedule() {
  if (!native || !(await status()).allowed) return;
  await channel();
  const set = await Notifications.getAllScheduledNotificationsAsync();
  const daily = async (id: keyof typeof TIMES, title: string, body: string) => {
    const [hour, minute] = timeOf(id).split(':').map(Number);
    // Android may still be about to deliver this one: setting it again would push it to tomorrow.
    const old = set.find((n) => n.identifier === id)?.trigger as { hour?: number; minute?: number } | null | undefined;
    if (old?.hour === hour && old.minute === minute && maybeLate(timeOf(id), new Date())) return;
    await Notifications.scheduleNotificationAsync({
      identifier: id, content: { title, body, data: { url: '/' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL },
    });
  };
  await daily('morning', 'Good morning', 'See today’s habits, and answer for last night.');
  await daily('night', 'How was today?', 'Mark your habits and write a few lines.');
}
/** Monday's reminder that the weekly note is there. Only set while this week has an entry for it, and you are signed in. */
export async function weekReminder() {
  if (!native) return;
  const monday = weekStart(dayOf(new Date())), next = addDays(monday, 7);
  const wanted = !!device('account') && [...all('entry')].some(([day, e]) => day >= monday && day < next && e.weekly && e.text.trim());
  // Signed out: this morning's goes too, if it has not been delivered yet.
  if (!device('account')) await Notifications.cancelScheduledNotificationAsync(`week.${monday}`);
  if (!wanted) return Notifications.cancelScheduledNotificationAsync(`week.${next}`);
  if (!(await status()).allowed) return;
  await channel();
  await Notifications.scheduleNotificationAsync({
    identifier: `week.${next}`, content: { title: 'A look back at your week', body: 'Your weekly note should be ready.', data: { url: '/week' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(`${next}T09:00:00`), channelId: CHANNEL },
  });
}
/** Asks for permission if needed, then sends a reminder in five seconds. False if notifications are blocked. */
export async function sendTest(): Promise<boolean> {
  if (!native) return false;
  await channel();
  if (!(await Notifications.requestPermissionsAsync()).granted) return false;
  await schedule();
  await Notifications.scheduleNotificationAsync({
    identifier: 'test', content: { title: 'Test reminder', body: 'Reminders can reach you.', data: { url: '/reminders' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
  return true;
}
export async function allowOnTime() { await Notifications.requestExactAlarmPermissionsAsync(); await schedule(); }
export const openPhoneSettings = () => Linking.openSettings();

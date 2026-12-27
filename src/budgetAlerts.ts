import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { device, setDevice } from './db.ts';
import { dateOf } from './lib/days.ts';
import { alerts, monthLength, rupees } from './lib/money.ts';
import { categories, spends } from './moneyStore.ts';

/** Phone only: tells you once a month when a budget passes 80%, and once when it is used up. Spending added on the web counts when the phone next syncs. */
export async function budgetAlerts() {
  if (Platform.OS !== 'android') return;
  const today = dateOf(new Date()), key = (id: string) => `alert.${today.slice(0, 7)}.${id}`;
  const due = () => alerts(spends(), categories(), today).filter((a) => a.level > Number(device(key(a.id)) ?? 0));
  if (!due().length || !(await Notifications.getPermissionsAsync()).granted) return;
  // Details stay hidden on a locked screen when the phone is set to hide them.
  await Notifications.setNotificationChannelAsync('budgets', { name: 'Budget alerts', importance: Notifications.AndroidImportance.DEFAULT, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE });
  // Looked up again and marked at once, so two checks at the same time cannot both send it.
  const now = due();
  const before = new Map(now.map((a) => [a.id, device(key(a.id)) ?? null]));
  for (const a of now) setDevice(key(a.id), String(a.level));
  const days = monthLength(today) - +today.slice(8);
  for (const a of now) await Notifications.scheduleNotificationAsync({
    identifier: key(a.id),
    content: {
      title: a.level === 100 ? (a.spent > a.limit ? `${a.name} is over budget` : `${a.name} budget is used up`) : `${a.name} has reached 80% of its budget`,
      body: `${a.spent > a.limit ? `${rupees(a.spent - a.limit)} over` : `${rupees(a.limit - a.spent)} left`}, with ${days ? `${days} ${days === 1 ? 'day' : 'days'}` : 'only today'} to go this month.`,
      data: { url: '/money' },
    },
    trigger: { channelId: 'budgets' },
  }).catch((e) => { setDevice(key(a.id), before.get(a.id)!); console.warn(e); }); // tried again next time
}

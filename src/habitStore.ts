import { Platform } from 'react-native';
import { all, put, remove, setSetting, setting } from './db.ts';
import { active, markKey, type Habit, type Marks, type State } from './lib/habits.ts';

export const habits = (): Habit[] => [...all('habit').values()].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
export const activeHabits = (day: string) => habits().filter((h) => active(h, day));
/** Every habit that has not been stopped, including any whose start is wrongly in the future. */
export const openHabits = (day: string) => habits().filter((h) => !h.end || h.end >= day);
export const marks = (): Marks => new Map([...all('mark')].map(([k, v]) => [k, v.state]));
export function mark(habitId: string, day: string, state: State | null) {
  if (state) put('mark', markKey(habitId, day), { state });
  else remove('mark', markKey(habitId, day));
}

/** The five habits a new install starts with. The tiny timestamp means real edits always win in a sync, and the phone's start dates win over a browser's. */
export function seed(today: string) {
  if (setting('seeded') || all('habit').size) return;
  ['Wake up by 8 AM', 'Walk 5,000 steps', 'Drink 3 to 3.5 L of water', 'Dinner before 8 PM', 'Work on self growth'].forEach((name, i) =>
    put('habit', `0${i}`, { id: `0${i}`, name, mode: 'daily', days: 0, times: 3, ask: 'night', start: today, end: null }, Platform.OS === 'web' ? 0 : 1));
  setSetting('seeded', '1');
}

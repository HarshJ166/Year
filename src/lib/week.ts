import { addDays, dayOf, MONTHS, weekday, weekStart } from './days.ts';

/** The weekly note, stored under its Monday. The server writes it; risk means it holds no analysis, only where to get help. */
export type Week = { risk?: boolean; title: string; cameUp: string; helped: string; next: string };

/** The Monday of the last week that is completely over. */
export const lastWeek = (today: string) => addDays(weekStart(today), -7);
/** 5 to 11 July, or 28 June to 4 July. */
export function weekName(monday: string) {
  const sunday = addDays(monday, 6), month = (d: string) => MONTHS[+d.slice(5, 7) - 1];
  return `${+monday.slice(8)}${month(monday) === month(sunday) ? '' : ` ${month(monday)}`} to ${+sunday.slice(8)} ${month(sunday)}`;
}
/** True once the server is done with a week: it has written the note, or Monday's last try at 8:15 PM has passed. */
export function weekClosed(monday: string, now: Date, written: boolean) {
  const today = dayOf(now), last = lastWeek(today);
  return written || monday < last || (monday === last && (weekday(today) > 0 || now >= new Date(`${today}T20:15:00`)));
}

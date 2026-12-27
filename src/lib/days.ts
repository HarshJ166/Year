// A "day" is a local-time 'YYYY-MM-DD' string. Until 4 AM it still belongs to the day before.
export const CUTOFF_HOUR = 4;
const pad = (n: number) => String(n).padStart(2, '0');
const utc = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));

export function dayOf(now: Date): string {
  return dateOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < CUTOFF_HOUR ? 1 : 0)));
}
/** The plain calendar date, for money: banks change month at midnight. */
export const dateOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const timeOfDay = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const addDays = (day: string, n: number) => new Date(utc(day) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 864e5);
export const yearLength = (year: number) => daysBetween(`${year}-01-01`, `${year + 1}-01-01`);
export const dayOfYear = (day: string) => daysBetween(day.slice(0, 4) + '-01-01', day) + 1;
/** Monday = 0 ... Sunday = 6 */
export const weekday = (day: string) => (new Date(utc(day)).getUTCDay() + 6) % 7;
export const weekStart = (day: string) => addDays(day, -weekday(day));

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longDate = (day: string) => `${WEEKDAYS[weekday(day)]}, ${+day.slice(8)} ${MONTHS[+day.slice(5, 7) - 1]}`;

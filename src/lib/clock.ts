/** True for 90 minutes after a daily 'HH:MM' time, while a delayed reminder may still be on its way. */
export const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export function maybeLate(time: string, now: Date): boolean {
  const [h, m] = time.split(':').map(Number);
  return (now.getHours() * 60 + now.getMinutes() - h * 60 - m + 1440) % 1440 < 90;
}

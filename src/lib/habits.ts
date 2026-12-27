import { addDays, dayOfYear, daysBetween, weekday, weekStart, yearLength } from './days.ts';

export type State = 'kept' | 'missed' | 'skipped';
export type Schedule = {
  mode: 'daily' | 'days' | 'times';
  /** For 'days': bit 0 = Monday ... bit 6 = Sunday. */
  days: number;
  /** For 'times': how many days a week. */
  times: number;
};
export type Habit = Schedule & {
  id: string;
  name: string;
  /** Earlier schedules, oldest first, so a change never rewrites past days. */
  past?: (Schedule & { until: string })[];
  /** 'morning' habits (sleep) are answered the next day. */
  ask: 'night' | 'morning';
  start: string;
  /** Last day it applied, or null while active. */
  end: string | null;
};
export type Marks = Map<string, State>;
export const markKey = (habitId: string, day: string) => `${habitId}|${day}`;

export const active = (h: Habit, day: string) => day >= h.start && (!h.end || day <= h.end);
/** Expected on this exact day. "Times a week" habits never are, so a quiet day is not a miss. */
const scheduleOn = (h: Habit, day: string): Schedule => h.past?.find((p) => day <= p.until) ?? h;
export function due(h: Habit, day: string): boolean {
  if (!active(h, day)) return false;
  const s = scheduleOn(h, day);
  return s.mode === 'daily' || (s.mode === 'days' && !!(s.days & (1 << weekday(day))));
}
/** Saves an edit made today. A new schedule starts today; days before it keep the old one. */
export function editHabit(old: Habit, next: Habit, today: string): Habit {
  // It can only start in the future if the phone's date was wrong when it was added.
  if (old.start > today) return { ...next, start: today, past: [] };
  const yesterday = addDays(today, -1), was = scheduleOn(old, today);
  // Entries reaching past yesterday also come from a wrong date; 'was' carries their schedule on.
  const past = (old.past ?? []).filter((p) => p.until <= yesterday);
  const same = was.mode === next.mode && (was.mode !== 'days' || was.days === next.days) && (was.mode !== 'times' || was.times === next.times);
  if (same || old.start > yesterday || past.at(-1)?.until === yesterday) return { ...next, past };
  return { ...next, past: [...past, { mode: was.mode, days: was.days, times: was.times, until: yesterday }] };
}

/** Days kept in upTo's year, so far. */
export function total(h: Habit, marks: Marks, upTo: string): number {
  let n = 0;
  for (const [k, s] of marks) {
    if (s !== 'kept' || !k.startsWith(h.id + '|')) continue;
    const day = k.slice(h.id.length + 1);
    if (day <= upTo && day.slice(0, 4) === upTo.slice(0, 4)) n++;
  }
  return n;
}
export function thisWeek(h: Habit, marks: Marks, day: string): number {
  const from = weekStart(day);
  let n = 0;
  for (let i = 0; i < 7; i++) if (marks.get(markKey(h.id, addDays(from, i))) === 'kept') n++;
  return n;
}

export type Dot = 'future' | 'today' | 'skipped' | 'none' | 0 | 1 | 2 | 3 | 4;

/** How a past day went. 0 = nothing kept, 4 = everything. 'none' = nothing was expected or done. */
export function dayLevel(habits: Habit[], marks: Marks, day: string): 'skipped' | 'none' | 0 | 1 | 2 | 3 | 4 {
  let want = 0, kept = 0, skipped = 0;
  for (const h of habits) {
    const s = marks.get(markKey(h.id, day));
    if (s === 'kept') { kept++; want++; }
    else if (s === 'skipped') skipped++;
    else if (due(h, day)) want++;
  }
  if (!want) return skipped ? 'skipped' : 'none';
  return kept === 0 ? 0 : kept === want ? 4 : (Math.min(3, Math.max(1, Math.round((kept / want) * 4))) as 1 | 2 | 3);
}

export function yearDots(habits: Habit[], marks: Marks, today: string): Dot[] {
  const year = +today.slice(0, 4), now = dayOfYear(today);
  return Array.from({ length: yearLength(year) }, (_, i) =>
    i + 1 > now ? 'future' : i + 1 === now ? 'today' : dayLevel(habits, marks, addDays(`${year}-01-01`, i)));
}

/** A day counts as kept when about three quarters of its habits were done. */
export function yearSummary(habits: Habit[], marks: Marks, today: string) {
  const jan1 = today.slice(0, 4) + '-01-01';
  let kept = 0, of = 0, skipped = 0;
  for (let i = 0; i <= daysBetween(jan1, today); i++) {
    const day = addDays(jan1, i), l = dayLevel(habits, marks, day);
    if (l === 'skipped') skipped++;
    else if (l !== 'none') {
      // Today only counts once it is kept, so an unfinished day never looks like a miss.
      if (l >= 3) { kept++; of++; } else if (day < today) of++;
    }
  }
  return { kept, of, skipped };
}

/** Yesterday's 'morning' habits that still need an answer. */
export const unanswered = (habits: Habit[], marks: Marks, today: string) =>
  habits.filter((h) => h.ask === 'morning' && due(h, addDays(today, -1)) && !marks.has(markKey(h.id, addDays(today, -1))));
/** Habits to show today, and how many still need doing. */
export function todayList(habits: Habit[], marks: Marks, today: string) {
  const list = habits.filter((h) => due(h, today) || (h.mode === 'times' && active(h, today)));
  const left = list.filter((h) => h.ask === 'night' && h.mode !== 'times' && !marks.has(markKey(h.id, today))).length;
  return { list, left };
}

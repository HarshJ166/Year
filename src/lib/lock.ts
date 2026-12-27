/** covered: out of sight for now. locked: needs a fingerprint or the phone's PIN. */
export type Lock = { now: 'open' | 'covered' | 'locked'; left: number };
export const AWAY = 60_000;

/** Covers the app the moment you leave, and locks it if you were gone a minute or the clock went backwards. */
export function step(s: Lock, app: string, time: number): Lock {
  if (s.now === 'open' && app === 'background') return { now: 'covered', left: time };
  if (s.now === 'covered' && app === 'active') return { ...s, now: time < s.left || time - s.left >= AWAY ? 'locked' : 'open' };
  return s;
}

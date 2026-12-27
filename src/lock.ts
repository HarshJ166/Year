import { SecurityLevel, authenticateAsync, cancelAuthenticate, getEnrolledLevelAsync } from 'expo-local-authentication';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';
import { useSyncExternalStore } from 'react';
import { AppState, Keyboard, Platform } from 'react-native';
import { device, setDevice } from './db.ts';
import { step, type Lock } from './lib/lock.ts';

/** Android only, and set on each phone separately. A browser has no lock of its own. */
export const canLock = Platform.OS === 'android';
let on = canLock && device('lock') === '1', state: Lock = { now: on ? 'locked' : 'open', left: 0 };
const listeners = new Set<() => void>(), listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const show = (s: Lock) => { if (s === state) return; state = s; if (s.now !== 'open') Keyboard.dismiss(); listeners.forEach((l) => l()); };

// Keeps the app's contents out of the recent-apps view. Android ties that to blocking screenshots.
// Allowed first, because the library skips a repeated request even when Android has made a new window.
export const hide = () => allowScreenCaptureAsync('lock').then(() => (on ? preventScreenCaptureAsync('lock') : undefined)).catch(console.warn);
if (canLock) {
  AppState.addEventListener('change', (app) => {
    if (!on) return;
    if (app === 'active') hide(); // the window may be a new one
    show(step(state, app, Date.now()));
  });
}
export const useLock = () => useSyncExternalStore(listen, () => state.now, () => state.now);
export const useLockOn = () => useSyncExternalStore(listen, () => on, () => on);

/** Asks for a fingerprint, or the phone's PIN. A phone with no screen lock at all has nothing to ask for. */
async function ask(promptMessage: string): Promise<'yes' | 'no' | 'none'> {
  try {
    if ((await getEnrolledLevelAsync()) === SecurityLevel.NONE) return 'none';
    return (await authenticateAsync({ promptMessage })).success ? 'yes' : 'no';
  } catch (e) { console.warn(e); return 'no'; }
}
export async function unlock() {
  if ((await ask('Unlock Year')) !== 'no') show({ now: 'open', left: 0 });
}
/** For the button: clears a prompt that got stuck, then asks again. */
export const retry = () => cancelAuthenticate().catch(() => {}).then(unlock);
/** Turns the lock on or off. Returns false when the phone itself has no screen lock to use. */
export async function toggleLock() {
  const answer = await ask(on ? 'Turn off the lock' : 'Turn on the lock');
  if (answer === 'no') return true;
  if (answer === 'none' && !on) return false;
  on = !on;
  setDevice('lock', on ? '1' : null);
  hide();
  listeners.forEach((l) => l());
  return true;
}

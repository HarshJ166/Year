import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/client';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { device, forget, receive, newId, setDevice, unsent, type Stored } from './db.ts';

const web = Platform.OS === 'web';
const SERVER = web ? globalThis.location?.origin ?? '' : 'https://year.work-harsh268.workers.dev';
const native = web ? null : expoClient({ scheme: 'year365', storagePrefix: 'year', storage: SecureStore });
const auth = createAuthClient({ baseURL: SERVER, plugins: native ? [native] : [] });

/** 'ended' means backup stopped by itself, so the Today screen should say so. */
let state = { account: undefined as string | undefined, name: undefined as string | undefined, note: '', ended: false };
const listeners = new Set<() => void>();
const show = (o: Partial<typeof state>) => { state = { ...state, ...o }; listeners.forEach((l) => l()); };
export const useSyncState = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => state);

export const BACKED_UP = 'Everything is backed up';

let checked = 0;
function ended() {
  setDevice('account', null); setDevice('ended', '1');
  show({ account: undefined, ended: true, note: 'You’ve been signed out. Sign in again to keep backing up.' });
}
/** Asks the server who is signed in. No answer (offline) changes nothing. */
async function whoAmI() {
  const { data, error } = await auth.getSession();
  if (error) return;
  checked = Date.now();
  if (!data) return state.account ? ended() : undefined;
  setDevice('account', data.user.email); setDevice('name', data.user.name); setDevice('ended', null);
  show({ account: data.user.email, name: data.user.name, ended: false });
}
export async function signIn() {
  show({ note: '' });
  // The browser leaves this page here; the phone comes back to it.
  const { error } = await auth.signIn.social({ provider: 'google', callbackURL: '/profile', errorCallbackURL: '/profile' }).catch(() => ({ error: true }));
  if (!error && web) return;
  if (!error) await whoAmI().catch(() => {});
  if (state.account) return sync();
  show({ note: error ? 'Couldn’t reach sign-in. Check your internet and try again.' : 'You weren’t signed in. This app only accepts its owner’s Google account.' });
}
export async function signOut() {
  if (web) {
    // Someone else may use this browser next, so nothing stays here, and nothing unsent may be lost.
    await sync();
    if (!state.account) return;
    if (unsent().length) return show({ note: 'Still signed in: some changes aren’t backed up yet.' });
  }
  // On the phone, auth.signOut() throws the key away before it asks the server, so the server is told first.
  if (!web && !(await post('/api/auth/sign-out', {}).catch(() => null))?.ok && state.account) return show({ note: 'Still signed in: check your internet and try again.' });
  const { error } = await auth.signOut().catch(() => ({ error: true }));
  if (web && error) return show({ note: 'Still signed in: check your internet and try again.' });
  setDevice('account', null); setDevice('name', null); setDevice('cursor', null); setDevice('ended', null);
  show({ account: undefined, note: '', ended: false });
  // Something was written while the server was answering: keep it rather than lose it.
  if (web && unsent().length) return show({ note: 'You’re signed out. A change you just made is still only on this device.' });
  if (web) { forget(); globalThis.location.replace('/'); }
}

/** Sends JSON to the server as the signed-in user. Null when signed out. */
export async function post(path: string, body: unknown, wait = 20_000) {
  if (!state.account) return null;
  const cookie = web ? '' : await (auth as unknown as { getCookie: () => Promise<string> }).getCookie();
  const r = await fetch(SERVER + path, {
    method: 'POST', credentials: web ? 'same-origin' : 'omit', signal: AbortSignal.timeout(wait),
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie, 'expo-origin': 'year365://' } : null) }, body: JSON.stringify(body),
  });
  if (state.account && (r.status === 401 || r.status === 403)) ended();
  return r;
}

let running = false, again = false;
export async function sync() {
  if (!state.account) return;
  if (running) { again = true; return; }
  running = true;
  try {
    // Asking once a day renews the sign-in, which otherwise ends 90 days after it began.
    if (Date.now() - checked > 864e5) await whoAmI();
    if (!state.account) return;
    for (let more = true; more;) {
      const changes = unsent(), since = Number(device('cursor') ?? 0);
      if (!device('id')) setDevice('id', newId());
      const r = await post('/api/sync', { since, changes, now: Date.now(), device: device('id') });
      if (!r || !state.account) return; // signed out while this was away
      if (!r.ok) throw new Error(`sync ${r.status}`);
      const a = await r.json() as { kept: Stored[]; rows: Stored[]; cursor: number; more: boolean };
      if (!state.account) return; // signed out while this was away
      receive(changes, a.kept, a.rows, a.cursor);
      more = a.more || changes.length > 0;
    }
    show({ note: BACKED_UP });
  } catch (e) {
    console.warn(e);
    show({ note: 'Not backed up yet. It will retry when you’re online.' });
  } finally {
    running = false;
    if (again) { again = false; sync(); }
  }
}

/** Keeps this device in step: soon after each change, on opening the app, and every minute while it is open. */
export function useSync(ready: boolean, version: number) {
  useEffect(() => {
    if (!ready) return;
    show({ account: device('account'), name: device('name'), ended: !!device('ended') });
    if (state.account) sync();
    else if (web) whoAmI().then(sync).catch(() => {});
    const timer = setInterval(() => { if (AppState.currentState === 'active') sync(); }, 60_000);
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'inactive') Promise.resolve().then(sync); }); // on leaving too, once the open screen has saved
    return () => { clearInterval(timer); sub.remove(); };
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(sync, 1500);
    return () => clearTimeout(t);
  }, [ready, version]);
}

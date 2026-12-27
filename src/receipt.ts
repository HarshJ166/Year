import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { newId } from './db.ts';
import { dateOf, timeOfDay } from './lib/days.ts';
import { draftFrom, type Draft, type Receipt } from './lib/receipt.ts';
import { accounts, categories, spends } from './moneyStore.ts';
import { post } from './sync.ts';

export type Trouble = 'sign-in' | 'offline' | 'limit' | 'unreadable';

/** Shrinks the picture, has it read, and returns a form to check. Throws a Trouble as the error's message. */
export async function readScreenshot(uri: string): Promise<Draft> {
  const fail = (t: Trouble) => new Error(t);
  let image: string;
  try {
    let shot = await ImageManipulator.manipulate(uri).renderAsync();
    if (shot.width > 1000) shot = await ImageManipulator.manipulate(uri).resize({ width: 1000 }).renderAsync();
    image = `data:image/jpeg;base64,${(await shot.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true })).base64}`;
  } catch (e) { console.warn(e); throw fail('unreadable'); }
  const now = new Date(), today = dateOf(now);
  const r = await post('/api/receipt', { image, today, categories: categories().filter((c) => !c.gone).map((c) => c.name) }, 45_000).catch(() => { throw fail('offline'); });
  if (!r || r.status === 401 || r.status === 403) throw fail('sign-in');
  if (r.status === 429) throw fail('limit');
  if (!r.ok) throw fail('unreadable');
  return draftFrom(await r.json() as Receipt, { spends: spends(), categories: categories(), accounts: accounts(), today, now: timeOfDay(now) });
}

// Kept in memory, so payment details never end up in a web address or the browser's history.
const held = new Map<string, unknown>();
export const hold = (x: unknown) => { const key = newId(); held.set(key, x); return key; };
export const take = <X>(key?: string) => (key ? held.get(key) as X | undefined : undefined);

/** Opens the phone's photo picker, or the browser's file chooser, and hands the picture to the reading screen. */
export async function pickScreenshot(go: (path: { pathname: '/shared'; params: { picked: string } }) => void) {
  const r = await launchImageLibraryAsync({ mediaTypes: ['images'] }).catch((e) => { console.warn(e); return null; });
  if (r && !r.canceled) go({ pathname: '/shared', params: { picked: hold(r.assets[0].uri) } });
}

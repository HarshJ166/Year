import { all } from './db.ts';
import { ACCOUNTS, CATEGORIES, withDefaults } from './lib/money.ts';

/** Includes removed ones, so past spending keeps its names. */
export const categories = () => withDefaults(CATEGORIES, all('category'));
export const accounts = () => withDefaults(ACCOUNTS, all('account'));
export const spends = () => [...all('spend').values()];
export const nameOf = (list: { id: string; name: string }[], id: string) => list.find((x) => x.id === id)?.name ?? '';

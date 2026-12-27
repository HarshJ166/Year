import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, Switch, TextInput, View } from 'react-native';
import { all, put, remove, useStore, type Entry } from '../db.ts';
import { MOODS } from '../lib/csv.ts';
import { dark, font, useTheme } from '../theme.ts';
import { Screen, T } from './index.tsx';

/** One day's journal entry. It saves itself a moment after each change, and when you leave. */
export function EntryEditor({ day, header, title, tab }: { day: string; header: ReactNode; title: string; tab?: boolean }) {
  const c = useTheme();
  useStore();
  // Only what was just typed is held here. Everything else always comes from storage, because this
  // screen stays open while another screen or device may change the same entry.
  const [draft, setDraft] = useState<Partial<Entry> | null>(null);
  const pending = useRef<Partial<Entry> | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stored = () => all('entry').get(day) ?? { mood: null, text: '', weekly: false };
  const e: Entry = { ...stored(), ...draft }, saved = !draft && all('entry').has(day);
  const flush = () => {
    clearTimeout(timer.current);
    if (!pending.current) return;
    const x: Entry = { ...stored(), ...pending.current };
    if (x.text.trim() || x.mood !== null || x.weekly) put('entry', day, x);
    else if (all('entry').has(day)) remove('entry', day);
    pending.current = null;
    setDraft(null);
  };
  const change = (o: Partial<Entry>) => {
    pending.current = { ...pending.current, ...o };
    setDraft(pending.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 600);
  };
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'active') flush(); });
    return () => { sub.remove(); flush(); };
  }, []);
  const ramp = c === dark ? c.ramp : [...c.ramp].reverse();
  return (
    <Screen tab={tab} footer={
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, borderTopWidth: 1, borderColor: c.line, paddingTop: 8 }}>
        <View style={{ flex: 1 }}>
          <T>Include in weekly note</T>
          <T kind="small" soft>{e.weekly ? 'AI will read this entry on Sunday.' : 'This entry stays out of the AI note.'}</T>
        </View>
        <Switch aria-label="Include in weekly note" value={e.weekly} onValueChange={(weekly) => change({ weekly })}
          trackColor={{ true: c.ink, false: c.edge }} thumbColor={e.weekly ? c.bg : c.ink} {...({ activeThumbColor: c.bg } as object)} />
      </View>
    }>
      {header}
      <T kind="h1" style={tab && { fontSize: 38, lineHeight: 44 }}>{title}</T>
      <View role="radiogroup" aria-label="Mood" style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 22, marginHorizontal: -6 }}>
        {MOODS.map((name, i) => {
          const on = e.mood === i;
          return (
            <Pressable key={name} role="radio" aria-checked={on} onPress={() => change({ mood: on ? null : i })} style={{ width: 62, minHeight: 72, alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: ramp[i] }} />
              </View>
              <T kind="small" maxFontSizeMultiplier={1.2} style={{ color: on ? c.ink : c.soft, fontFamily: font[on ? 500 : 400] }}>{name}</T>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 24 }}>
        <T kind="label" soft>What’s on your mind?</T>
        <T kind="small" soft role="status">{saved ? 'Saved' : ''}</T>
      </View>
      <TextInput aria-label="What’s on your mind?" multiline maxLength={100000} value={e.text} onChangeText={(text) => change({ text })} onBlur={flush} textAlignVertical="top"
        placeholder="A few lines are enough." placeholderTextColor={c.soft}
        style={[{ flexGrow: 1, minHeight: 200, marginTop: 8, padding: 0, color: c.ink, fontFamily: font[400], fontSize: 19, lineHeight: 29 }, { outlineStyle: 'none' } as object]} />
    </Screen>
  );
}

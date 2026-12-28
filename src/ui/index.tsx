import { useEffect, useState, type ReactNode, type Ref } from 'react';
import { AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent, type ScrollViewInstance, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { CaretLeft, Check as CheckIcon } from './icons.js';
import { reload } from '../db.ts';
import { dayOf } from '../lib/days.ts';
import { dotsSvg } from '../lib/dots.ts';
import type { Dot } from '../lib/habits.ts';
import { font, useTheme } from '../theme.ts';

/** Today, kept right across 4 AM and when the app comes back to the front. */
export function useToday(of = dayOf) {
  const [day, setDay] = useState(() => of(new Date()));
  useEffect(() => {
    const tick = () => setDay(of(new Date()));
    const timer = setInterval(tick, 30_000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { tick(); reload(); } });
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
  return day;
}

const kinds = {
  body: { fontSize: 16, lineHeight: 22, w: 400 }, row: { fontSize: 17, lineHeight: 22, letterSpacing: -0.17, w: 400 },
  note: { fontSize: 15, lineHeight: 21, w: 400 }, small: { fontSize: 14, lineHeight: 19, w: 400 }, tiny: { fontSize: 13, lineHeight: 18, w: 400 },
  label: { fontSize: 15, lineHeight: 21, w: 500 }, strong: { fontSize: 16, lineHeight: 22, w: 500 },
  h1: { fontSize: 30, lineHeight: 36, letterSpacing: -0.75, w: 600 }, big: { fontSize: 82, lineHeight: 88, letterSpacing: -2, w: 600 },
} as const;
export function T({ kind = 'body', soft, style, ...p }: TextProps & { kind?: keyof typeof kinds; soft?: boolean }) {
  const c = useTheme(), { w, ...k } = kinds[kind];
  const heading = kind === 'h1' ? ({ role: 'heading' } as const) : null;
  return <Text {...heading} maxFontSizeMultiplier={kind === 'big' ? 1.1 : 1.6} {...p}
    style={[{ color: soft ? c.soft : c.ink, fontFamily: font[w] }, k, style]} />;
}

/** Dragging puts the keyboard away, to make room for the rest of a form. Not while writing, where you scroll to read back. */
export function Screen({ children, footer, tab, writing, scroll, onResize }:
  { children: ReactNode; footer?: ReactNode; tab?: boolean; writing?: boolean; scroll?: Ref<ScrollViewInstance>; onResize?: (e: LayoutChangeEvent) => void }) {
  const c = useTheme();
  return (
    <SafeAreaView edges={tab ? ['top'] : ['top', 'bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'android'} style={s.column}>
        <ScrollView ref={scroll} onLayout={onResize} keyboardDismissMode={writing || Platform.OS === 'web' ? 'none' : 'on-drag'} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[s.content, tab && !footer && { paddingBottom: 96 }]}>{children}</ScrollView>
        {footer ? <View style={s.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
/** Goes back, or to Today when this screen was opened directly. */
export const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
/** After saving: to Money, or back to another unsaved expense if one is waiting underneath. */
export const finish = (nav: { index?: number; routes: { name: string }[] } | undefined, screens: number) =>
  (nav?.routes.slice(0, (nav.index ?? 0) + 1 - screens).some((r) => r.name === 'spend') ? router.dismiss(screens) : router.dismissTo('/money'));
export function Back({ note }: { note?: string }) {
  const c = useTheme();
  return (
    <View style={s.back}>
      <IconButton label="Back" onPress={leave}><CaretLeft size={22} color={c.ink} /></IconButton>
      {note ? <T kind="note" soft>{note}</T> : null}
    </View>
  );
}
export function IconButton({ label, onPress, children, style }: { label: string; onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Pressable role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [s.icon, pressed && s.pressed, style]}>{children}</Pressable>;
}
export function Button({ title, onPress, quiet, disabled }: { title: string; onPress: () => void; quiet?: boolean; disabled?: boolean }) {
  const c = useTheme();
  return (
    <Pressable role="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, !quiet && { backgroundColor: disabled ? c.line : c.accent }, pressed && s.pressed]}>
      <T kind="strong" style={{ color: quiet ? c.ink : disabled ? c.soft : c.onAccent, textAlign: 'center' }}>{title}</T>
    </Pressable>
  );
}
export function Segments<V extends string>({ options, value, onChange, label, height = 44 }:
  { options: [V, string][]; value: V | null; onChange: (v: V) => void; label: string; height?: number }) {
  const c = useTheme();
  return (
    <View role="radiogroup" aria-label={label} style={[s.segments, { borderColor: c.edge }]}>
      {options.map(([v, title]) => (
        <Pressable key={v} role="radio" aria-checked={v === value} onPress={() => onChange(v)}
          style={[s.segment, { minHeight: height }, v === value && { backgroundColor: c.ink }]}>
          <T kind="small" style={{ fontFamily: font[500], textAlign: 'center', color: v === value ? c.onInk : c.ink }}>{title}</T>
        </Pressable>
      ))}
    </View>
  );
}
/** One choice from any number of options, wrapping onto more lines. */
export function Chips({ options, value, onChange, label }: { options: [string, string][]; value: string; onChange: (v: string) => void; label: string }) {
  const c = useTheme();
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([v, title]) => (
        <Pressable key={v} role="radio" aria-checked={v === value} onPress={() => onChange(v)}
          style={{ minHeight: 44, maxWidth: '100%', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 14, borderWidth: 1, justifyContent: 'center', borderColor: v === value ? c.ink : c.edge, backgroundColor: v === value ? c.ink : 'transparent' }}>
          <T kind="note" style={{ fontFamily: font[500], color: v === value ? c.onInk : c.ink }}>{title}</T>
        </Pressable>
      ))}
    </View>
  );
}
export function Tick({ on, size = 28 }: { on: boolean; size?: number }) {
  const c = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: on ? c.ink : c.edge, backgroundColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {on ? <CheckIcon size={size - 12} color={c.onInk} weight="bold" /> : null}
    </View>
  );
}
export function CheckRow({ title, note, on, onPress, line }: { title: string; note?: string; on: boolean; onPress: () => void; line?: boolean }) {
  const c = useTheme();
  return (
    <Pressable role="checkbox" aria-checked={on} aria-label={note ? `${title}, ${note}` : title} onPress={onPress}
      style={({ pressed }) => [s.row, line && { minHeight: 49, borderBottomWidth: 1, borderColor: c.line }, pressed && s.pressed]}>
      <T kind="row" style={s.grow}>{title}</T>
      {note ? <T kind="small" soft>{note}</T> : null}
      <Tick on={on} />
    </Pressable>
  );
}
/** The circle ticks it off; the words open it for editing. */
export function TodoRow({ title, done, onToggle, onEdit }: { title: string; done: boolean; onToggle: () => void; onEdit: () => void }) {
  return (
    <View style={s.row}>
      <Pressable role="button" aria-label={`Edit ${title}`} onPress={onEdit} style={[s.grow, { minHeight: 44, justifyContent: 'center' }]}>
        <T kind="row" soft={done} style={[s.grow, { flex: 0 }, done && { textDecorationLine: 'line-through' }]}>{title}</T>
      </Pressable>
      <Pressable role="checkbox" aria-checked={done} aria-label={title} onPress={onToggle} style={[s.icon, { marginRight: -8 }]}><Tick on={done} size={24} /></Pressable>
    </View>
  );
}
export function Dots({ dots, cols, size, gapX, gapY, offset, label, fixed }:
  { dots: Dot[]; cols: number; size: number; gapX: number; gapY: number; offset?: number; label: string; fixed?: boolean }) {
  const c = useTheme(), g = dotsSvg(dots, c, { cols, size, gapX, gapY, offset });
  return (
    <View role="img" aria-label={label} style={fixed ? { width: g.width } : { width: '100%', aspectRatio: g.width / g.height }}>
      <SvgXml xml={g.svg} width={fixed ? g.width : '100%'} height={fixed ? g.height : '100%'} />
    </View>
  );
}
export function Field({ label, style, onLayout }: { label: string; style?: StyleProp<TextStyle>; onLayout?: (e: LayoutChangeEvent) => void }) {
  return <T kind="label" soft onLayout={onLayout} style={[{ marginTop: 24, marginBottom: 10 }, style]}>{label}</T>;
}
export const useInput = (): TextStyle => {
  const c = useTheme();
  return { minHeight: 54, borderWidth: 1, borderColor: c.edge, borderRadius: 14, paddingHorizontal: 16, backgroundColor: c.surface, color: c.ink, fontFamily: font[400], fontSize: 17, outlineColor: c.ink } as TextStyle;
};

/** Fills the row, and lets very long words wrap instead of pushing the rest away. */
export const grow = { flex: 1, minWidth: 0, ...(Platform.OS === 'web' ? ({ overflowWrap: 'anywhere' } as object) : null) };
const s = StyleSheet.create({
  column: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 14, paddingBottom: 20 },
  footer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16 },
  back: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginLeft: -11, marginBottom: 18, minHeight: 44 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  segments: { flexDirection: 'row', padding: 3, borderWidth: 1, borderRadius: 14 },
  segment: { flex: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44, paddingVertical: 5 },
  grow,
  pressed: { opacity: 0.6 },
});

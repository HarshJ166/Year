import { useRef, useState } from 'react';
import { Keyboard, Pressable, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { CaretLeft, CaretRight } from '../ui/icons.js';
import { all, newId, put, remove } from '../db.ts';
import { MONTHS, addDays, dateOf, timeOfDay } from '../lib/days.ts';
import { effect, findDuplicate, monthSummary, rupees, toPaise, whenText, type Spend } from '../lib/money.ts';
import { isTime, realDay, type Draft } from '../lib/receipt.ts';
import { useLock } from '../lock.ts';
import { accounts, categories } from '../moneyStore.ts';
import { hold, pickScreenshot, take } from '../receipt.ts';
import { font, useTheme } from '../theme.ts';
import { Back, Button, Chips, Field, IconButton, Screen, Segments, T, finish, grow, leave, useInput } from '../ui';

const WHAT = { expense: 'expense', refund: 'refund', transfer: 'transfer' } as const;

export default function EditSpend() {
  const { id, draft } = useLocalSearchParams<{ id?: string; draft?: string }>(), old = id ? all('spend').get(id) : undefined;
  const [read] = useState<Draft | null>(() => take<Draft>(draft) ?? null);
  const nav = useNavigation(), unlocked = useLock() === 'open', c = useTheme(), input = useInput(), today = dateOf(new Date());
  const others = [...all('spend')].filter(([k]) => k !== id).map(([, s]) => s);
  const open = accounts().filter((a) => !a.gone || a.id === old?.account), cats = categories().filter((x) => !x.gone || x.id === old?.category);
  const [s, setS] = useState<Spend>(() => {
    const last = others.at(-1)?.account;
    return old ?? read?.spend ?? { kind: 'expense', amount: 0, category: '', account: open.some((a) => a.id === last) ? last! : open[0]?.id ?? '', shop: '', day: today, time: timeOfDay(new Date()), ref: '' };
  });
  const [text, setText] = useState(old ? rupees(old.amount).slice(1) : read?.text ?? ''), [deleting, setDeleting] = useState(false);
  // Typed as DD/MM/YYYY and a 24-hour time. Open from the start when the screenshot’s own could not be read.
  const asTyped = (x: Spend) => ({ date: x.day.split('-').reverse().join('/'), time: x.time });
  const [when, setWhen] = useState(read?.when ? asTyped(s) : null);
  const day = when ? when.date.trim().split('/').map((x) => x.padStart(2, '0')).reverse().join('-') : s.day, time = when ? when.time.trim().padStart(5, '0') : s.time;
  const whenOk = !when || (realDay(day) && isTime(time) && day >= '2000' && `${day} ${time}` <= `${today} ${timeOfDay(new Date())}`);
  const set = (o: Partial<Spend>) => setS((x) => ({ ...x, ...o }));
  const amount = toPaise(text), transfer = s.kind === 'transfer', next: Spend = { ...s, ...(whenOk && { day, time }), ref: s.ref.trim(), amount: amount ?? 0, shop: s.shop.trim(), category: transfer ? '' : s.category };
  const ok = whenOk && !!amount && !!s.account && (transfer || !!s.category);
  const save = () => {
    if (!ok) return;
    // An edit that leaves these alone was already accepted once.
    const same = old && (['kind', 'amount', 'shop', 'day', 'time', 'ref'] as const).every((k) => old[k] === next[k]);
    const found = same ? undefined : findDuplicate(next, others);
    if (found) return router.push({ pathname: '/duplicate', params: { draft: hold(next), twin: [...all('spend')].find(([, x]) => x === found)![0], ...(old && { id }) } });
    put('spend', old ? id! : newId(), next);
    if (read) finish(nav.getState(), 1);
    else leave();
  };

  const scroll = useRef<ScrollViewInstance>(null), clock = useRef<TextInputInstance>(null), number = useRef<TextInputInstance>(null), at = useRef({ category: 0, account: 0 });
  /** Puts the keyboard away and brings the next choice up. */
  const goTo = (next: 'category' | 'account') => { Keyboard.dismiss(); scroll.current?.scrollTo({ y: at.current[next] }); };

  const cat = transfer || !s.category ? undefined : monthSummary(others, categories(), next.day).byCategory.find((x) => x.id === s.category);
  const left = cat ? cat.limit - cat.spent - effect(next) : 0, month = next.day.slice(0, 7) === today.slice(0, 7) ? 'this month' : `in ${MONTHS[+next.day.slice(5, 7) - 1]}`;
  const note = transfer ? 'This won’t count as spending.' : !cat?.limit || !amount ? '' : left >= 0 ? `${cat.name} will have ${rupees(left)} left ${month}.` : `${cat.name} will be ${rupees(-left)} over budget ${month}.`;
  return (
    <Screen scroll={scroll} footer={
      <>
        {note ? <T kind="label" soft={!transfer && left > (cat?.limit ?? 0) * 0.2} style={{ marginBottom: 14 }}>{note}</T> : null}
        <Button title={`Save ${WHAT[s.kind]}`} disabled={!ok} onPress={save} />
        {old ? <Button quiet title={deleting ? 'Tap again to delete it' : `Delete ${WHAT[s.kind]}`} onPress={() => { if (!deleting) return setDeleting(true); remove('spend', id!); leave(); }} /> : null}
      </>
    }>
      <Back />
      <T kind="h1">{old ? 'Edit spending' : !read ? 'Add spending' : read.text ? 'Check and save' : 'We couldn’t read the amount'}</T>
      {read ? <T role="status" soft={!read.note} style={{ marginTop: 8 }}>{read.note || 'Read from your screenshot. Nothing is saved yet.'}</T> : null}
      {old || read ? null : <View style={{ alignItems: 'flex-start', marginLeft: -16 }}><Button quiet title="Read a payment screenshot" onPress={() => pickScreenshot((path) => router.replace(path))} /></View>}
      <Field label="Amount in ₹" />
      <TextInput aria-label="Amount in ₹" value={text} onChangeText={setText} autoFocus={unlocked && !old && !read?.text} keyboardType="decimal-pad" inputMode="decimal" maxLength={16} returnKeyType="next" onSubmitEditing={() => goTo(transfer ? 'account' : 'category')}
        placeholder="0" placeholderTextColor={c.soft} style={[input, { minHeight: 84, fontFamily: font[600], fontSize: 48 }]} />
      {text && !amount ? <T kind="note" role="alert" style={{ marginTop: 8 }}>Enter an amount above ₹0, with at most two decimals.</T> : null}
      <View style={{ marginTop: 20 }}>
        <Segments label="What was it?" value={s.kind} onChange={(kind) => set({ kind })} options={[['expense', 'Expense'], ['refund', 'Refund'], ['transfer', 'Own transfer']]} />
      </View>
      {transfer ? null : (
        <>
          <Field label="Category" onLayout={(e) => { at.current.category = e.nativeEvent.layout.y; }} />
          <Chips label="Category" value={s.category} onChange={(category) => { set({ category }); goTo('account'); }} options={cats.map((x) => [x.id, x.name])} />
        </>
      )}
      <Field label={s.kind === 'refund' ? 'Refunded to' : 'Paid from'} onLayout={(e) => { at.current.account = e.nativeEvent.layout.y; }} />
      {open.length <= 3
        ? <Segments label="Account" value={s.account} onChange={(account) => set({ account })} options={open.map((a) => [a.id, a.name])} />
        : <Chips label="Account" value={s.account} onChange={(account) => set({ account })} options={open.map((a) => [a.id, a.name])} />}
      <Field label="When" style={{ marginBottom: 2 }} />
      {when ? (
        <View style={{ marginTop: 8 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TextInput aria-label="Date, day/month/year" value={when.date} onChangeText={(date) => { setWhen({ ...when, date }); if (date.length === 10 && when.date.length < 10) clock.current?.focus(); }} maxLength={10} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => clock.current?.focus()} placeholder="DD/MM/YYYY" placeholderTextColor={c.soft} style={[input, { flex: 3, minWidth: 0 }]} />
            <TextInput ref={clock} selectTextOnFocus aria-label="Time, 24 hour" value={when.time} onChangeText={(time) => setWhen({ ...when, time })} maxLength={5} placeholder="HH:MM" placeholderTextColor={c.soft} style={[input, { flex: 2, minWidth: 0 }]} />
          </View>
          {whenOk ? null : <T kind="note" role="alert" style={{ marginTop: 8 }}>{`Use a date and 24-hour time that aren’t in the future, like ${asTyped({ ...s, day: addDays(today, -1) }).date} and 17:40.`}</T>}
        </View>
      ) : <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -11 }}>
        <IconButton label="Day before" onPress={() => set({ day: addDays(s.day, -1) })}><CaretLeft size={20} color={c.ink} /></IconButton>
        <Pressable role="button" aria-label={`${whenText(s, new Date())}. Change date and time`} onPress={() => setWhen(asTyped(s))} style={[grow, { minHeight: 44, justifyContent: 'center' }]}>
          <T style={{ textAlign: 'center', textDecorationLine: 'underline' }}>{whenText(s, new Date())}</T>
        </Pressable>
        {s.day < today ? <IconButton label="Day after" onPress={() => set({ day: addDays(s.day, 1) })}><CaretRight size={20} color={c.ink} /></IconButton> : <View style={{ width: 44 }} />}
      </View>}
      <Field label="Where or what for? (optional)" style={{ marginTop: 14 }} />
      <TextInput aria-label="Where or what for?" value={s.shop} onChangeText={(shop) => set({ shop })} maxLength={100} returnKeyType={read || old?.ref ? 'next' : 'done'} submitBehavior={read || old?.ref ? 'submit' : 'blurAndSubmit'} onSubmitEditing={() => number.current?.focus()}
        placeholder="Sharma General Store" placeholderTextColor={c.soft} style={input} />
      {read || old?.ref ? (
        <>
          <Field label="Payment number (optional)" />
          <TextInput ref={number} aria-label="Payment number" value={s.ref} onChangeText={(ref) => set({ ref })} maxLength={100} autoCapitalize="characters" autoCorrect={false} style={input} />
        </>
      ) : null}
    </Screen>
  );
}

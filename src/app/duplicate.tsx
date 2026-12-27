import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useNavigation } from 'expo-router';
import { all, newId, put } from '../db.ts';
import { norm, rupees, whenText, type Spend } from '../lib/money.ts';
import { accounts, categories, nameOf } from '../moneyStore.ts';
import { take } from '../receipt.ts';
import { useTheme } from '../theme.ts';
import { Back, Button, Screen, T, finish } from '../ui';

/** Its own screen, so any kind of Back returns to the form with everything still typed in. */
export default function Duplicate() {
  const p = useLocalSearchParams<{ draft: string; twin: string; id?: string }>(), c = useTheme();
  const next = take<Spend>(p.draft), twin = all('spend').get(p.twin), nav = useNavigation(), done = () => finish(nav.getState(), 2);
  if (!next) return <Redirect href="/money" />; // reloaded in a browser
  const card = (title: string, x: Spend) => {
    const category = nameOf(categories(), x.category);
    return (
      <View style={{ marginTop: 20, padding: 16, borderWidth: 1, borderColor: c.edge, borderRadius: 14, gap: 2 }}>
        <T kind="label" soft>{title}</T>
        <T kind="row" style={{ marginTop: 6 }}>{x.shop || (x.kind === 'transfer' ? 'Own transfer' : category)}</T>
        <T kind="h1" role="none">{rupees(x.amount)}</T>
        <T kind="note" soft>{whenText(x, new Date())}</T>
        <T kind="note" soft>{[category, nameOf(accounts(), x.account)].filter(Boolean).join(', ')}</T>
      </View>
    );
  };
  return (
    <Screen footer={
      <>
        <Button title={p.id ? 'Don’t save the change' : 'Don’t save again'} onPress={done} />
        <Button quiet title={p.id ? 'Save the change' : 'Save both'} onPress={() => { put('spend', p.id ?? newId(), next); done(); }} />
      </>
    }>
      <Back />
      <T kind="h1">{p.id ? 'This now matches another one' : 'You may have saved this already'}</T>
      <T soft style={{ marginTop: 8 }}>{norm(next.ref) && norm(next.ref) === norm(twin?.ref ?? '') ? 'Same payment number.' : 'Same amount at the same minute.'}</T>
      {twin ? card('Already saved', twin) : null}
      {card('This one', next)}
    </Screen>
  );
}

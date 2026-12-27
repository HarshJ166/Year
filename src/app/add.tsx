import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { all, newId, put, remove } from '../db.ts';
import { useTheme } from '../theme.ts';
import { Back, Button, Field, Screen, Segments, T, leave, useInput, useToday } from '../ui';

export default function Add() {
  const p = useLocalSearchParams<{ id?: string; note?: string }>(), c = useTheme(), input = useInput(), day = useToday();
  const [kind, setKind] = useState<'todo' | 'note'>(p.note ? 'note' : 'todo'), id = p.note ?? p.id;
  const todo = p.id ? all('todo').get(p.id) : undefined, note = p.note ? all('note').get(p.note) : undefined, old = !!(todo ?? note);
  const [text, setText] = useState(todo?.title ?? note?.text ?? ''), what = kind === 'todo' ? 'to-do' : 'note';
  const save = () => {
    if (!text.trim()) return;
    if (kind === 'todo') put('todo', old ? id! : newId(), { done: false, day, ...todo, title: text.trim() });
    else put('note', old ? id! : newId(), { day, ...note, text: text.trim() });
    leave();
  };
  const label = kind === 'todo' ? 'What needs doing?' : 'Your note';
  return (
    <Screen footer={
      <>
        <Button title={`${old ? 'Save' : 'Add'} ${what}`} disabled={!text.trim()} onPress={save} />
        {old ? <Button quiet title={`Delete ${what}`} onPress={() => { remove(kind, id!); leave(); }} /> : null}
      </>
    }>
      <Back />
      <T kind="h1">{old ? `Edit ${what}` : `Add a ${what}`}</T>
      {old ? null : <View style={{ marginTop: 20 }}><Segments<'todo' | 'note' | 'spend'> label="What are you adding?" value={kind} onChange={(k) => (k === 'spend' ? router.replace('/spend') : setKind(k))} options={[['todo', 'To-do'], ['note', 'Note'], ['spend', 'Spending']]} /></View>}
      <Field label={label} />
      <TextInput key={kind} aria-label={label} autoFocus={!old} value={text} onChangeText={setText} onSubmitEditing={kind === 'todo' ? save : undefined}
        multiline={kind === 'note'} maxLength={kind === 'todo' ? 200 : 20000} returnKeyType={kind === 'todo' ? 'done' : undefined} textAlignVertical={kind === 'note' ? 'top' : 'center'}
        placeholder={kind === 'todo' ? 'Call Mummy' : 'Something to remember'} placeholderTextColor={c.soft}
        style={[input, kind === 'note' && { minHeight: 220, paddingVertical: 14, lineHeight: 25 }]} />
    </Screen>
  );
}

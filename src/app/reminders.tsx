import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { setSetting, useStore } from '../db.ts';
import { TIMES, allowOnTime, clock, openPhoneSettings, schedule, sendTest, timeOf, useStatus } from '../reminders.ts';
import { useTheme } from '../theme.ts';
import { Back, Button, Field, Screen, Segments, T, leave, useInput } from '../ui';

export default function Reminders() {
  useStore();
  const [sent, setSent] = useState(false), [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const { st, check } = useStatus();
  const off = !!st && !st.allowed, blocked = off && !st.canAsk;
  const help = blocked || answer === 'no';
  const test = async () => {
    setAnswer(null);
    setSent(await sendTest().catch(() => false));
    check();
  };
  return (
    <Screen footer={help
      ? <><Button title="Open phone settings" onPress={openPhoneSettings} /><Button quiet title="Send another test" onPress={test} /></>
      : <Button title={answer === 'yes' ? 'Finish' : off ? 'Turn on reminders' : sent ? 'Send it again' : 'Send a test reminder'} onPress={answer === 'yes' ? leave : test} />}>
      <Back />
      <T kind="h1">Make sure reminders reach you</T>
      <T soft style={{ marginTop: 10 }}>{off && !blocked ? 'Reminders are off. Turn them on and we’ll send a test.' : 'Some phones block them to save battery.'}</T>
      <View style={{ marginTop: 22 }}>
        <Time id="morning" label="Morning" />
        <Time id="night" label="Night" />
      </View>
      {st?.allowed && !st.onTime ? (
        <View style={{ marginTop: 18, gap: 4 }}>
          <T kind="note">Allow “Alarms & reminders” so they arrive closer to the exact time.</T>
          <Pressable role="button" onPress={() => allowOnTime().then(check)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T kind="label" style={{ textDecorationLine: 'underline' }}>Allow on-time reminders</T>
          </Pressable>
        </View>
      ) : null}
      {sent && !off ? (
        <>
          <Field label="It should arrive in 5 seconds. Did it?" />
          <Segments label="Did the test reminder arrive?" value={answer} onChange={setAnswer} options={[['yes', 'Yes'], ['no', 'No']]} />
        </>
      ) : null}
      {blocked ? <T role="alert" kind="strong" style={{ marginTop: 22 }}>Notifications are blocked for this app.</T> : null}
      {help ? (
        <View style={{ marginTop: 16, gap: 8 }}>
          <T>1. Allow notifications for this app.</T>
          <T>2. Open Battery and choose Unrestricted.</T>
          <T>3. In the phone’s own Battery settings, add this app to “Never auto sleeping apps”.</T>
        </View>
      ) : null}
      {answer === 'yes' ? <T style={{ marginTop: 22 }}>Reminders are working.</T> : null}
    </Screen>
  );
}
const valid = (t: string) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(t);
function Time({ id, label }: { id: keyof typeof TIMES; label: string }) {
  const c = useTheme(), input = useInput(), [text, setText] = useState<string | null>(null), value = timeOf(id);
  const good = text === null || valid(text);
  // Saved as soon as it is a valid time, because Android can leave the screen without a blur.
  const change = (t: string) => { setText(t); if (valid(t)) setSetting(`reminder.${id}`, t.padStart(5, '0')); };
  useEffect(() => () => { schedule().catch(console.warn); }, []);
  const save = () => {
    if (!good) return; // leave the mistake and its message in view
    schedule().catch(console.warn);
    setText(null);
  };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, borderTopWidth: 1, borderColor: c.line }}>
      <T soft>{label}</T>
      {text === null ? (
        <Pressable role="button" aria-label={`${label} reminder, ${clock(value)}. Change`} onPress={() => setText(value)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <T style={{ textDecorationLine: 'underline' }}>{clock(value)}</T>
        </Pressable>
      ) : (
        <TextInput aria-label={`${label} time, 24 hour`} autoFocus value={text} onChangeText={change} onBlur={save} onSubmitEditing={save} maxLength={5}
          keyboardType="numbers-and-punctuation" style={[input, { minHeight: 44, width: 96, textAlign: 'center' }]} />
      )}
      {good ? null : <T kind="small" role="alert" style={{ width: '100%', paddingBottom: 8 }}>Use a 24-hour time, such as 23:30.</T>}
    </View>
  );
}

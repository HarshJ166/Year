import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { clearSharedPayloads, useIncomingShare } from 'expo-sharing';
import { hold, readScreenshot, take, type Trouble } from '../receipt.ts';
import { signIn, useSyncState } from '../sync.ts';
import { useTheme } from '../theme.ts';
import { Back, Button, Screen, T } from '../ui';

const SAYS: Record<Trouble | 'nothing', [title: string, text: string]> = {
  'sign-in': ['Sign in to read screenshots', 'Your screenshot is read by your own Cloudflare account, so the app needs to know it’s you.'],
  offline: ['Couldn’t reach the reader', 'Check your internet and try again, or type it in.'],
  limit: ['Today’s free reading is used up', 'It starts again tomorrow. You can type this one in.'],
  unreadable: ['We couldn’t read this one', 'Try again, or type it in.'],
  nothing: ['No picture arrived', 'Choose or share the payment screenshot again, or type it in.'],
};

function Reading({ uri, waiting }: { uri?: string; waiting: boolean }) {
  const c = useTheme(), { note } = useSyncState(), [trouble, setTrouble] = useState<Trouble | null>(null), [round, setRound] = useState(0);
  useEffect(() => {
    if (!uri) return;
    let here = true;
    readScreenshot(uri).then((draft) => {
      if (!here) return;
      if (Platform.OS !== 'web') clearSharedPayloads();
      router.replace({ pathname: '/spend', params: { draft: hold(draft) } });
    }).catch((e: Error) => { if (here) setTrouble(e.message in SAYS ? e.message as Trouble : 'unreadable'); });
    return () => { here = false; };
  }, [uri, round]);
  const says = trouble ?? (!uri && !waiting ? 'nothing' : null);
  if (!says) return (
    <Screen>
      <Back />
      <View role="status" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingBottom: 80 }}>
        <ActivityIndicator size="large" color={c.ink} />
        <T kind="strong">Reading your screenshot</T>
        <T kind="note" soft style={{ textAlign: 'center' }}>It’s read by Cloudflare and not kept. You check it before anything is saved.</T>
      </View>
    </Screen>
  );
  const type = () => { if (Platform.OS !== 'web') clearSharedPayloads(); router.replace('/spend'); };
  const again = () => { setTrouble(null); setRound((n) => n + 1); };
  return (
    <Screen footer={
      <>
        {says === 'sign-in' ? <Button title="Continue with Google" onPress={() => signIn().then(again)} /> : uri && says !== 'limit' ? <Button title="Try again" onPress={again} /> : null}
        <Button quiet title="Type it in instead" onPress={type} />
      </>
    }>
      <Back />
      <T kind="h1" role="alert">{SAYS[says][0]}</T>
      <T soft style={{ marginTop: 8 }}>{SAYS[says][1]}</T>
      {says === 'sign-in' && note ? <T kind="note" role="alert" style={{ marginTop: 12 }}>{note}</T> : null}
    </Screen>
  );
}

function FromPhone() {
  const { resolvedSharedPayloads, sharedPayloads, isResolving, error } = useIncomingShare();
  // Payment apps often send a line of text along with the picture.
  const uri = resolvedSharedPayloads.find((p) => p.contentType === 'image')?.contentUri?.replace(/^file:\/(?!\/)/, 'file:///');
  return <Reading key={uri} uri={uri} waiting={isResolving || (sharedPayloads.length > 0 && !resolvedSharedPayloads.length && !error)} />;
}
export default function Shared() {
  const { picked } = useLocalSearchParams<{ picked?: string }>();
  return picked || Platform.OS === 'web' ? <Reading key={picked} uri={take(picked)} waiting={false} /> : <FromPhone />;
}

import { useEffect } from 'react';
import { BackHandler, View } from 'react-native';
import { LockSimple } from 'phosphor-react-native';
import { hide, retry, unlock, useLock } from '../lock.ts';
import { useTheme } from '../theme.ts';
import { Button, Screen, T } from './index.tsx';

/** Drawn over the whole app, so anything half-typed underneath is still there afterwards. */
export function LockScreen() {
  const c = useTheme(), locked = useLock() === 'locked';
  useEffect(() => { hide(); }, []);
  useEffect(() => {
    if (!locked) return;
    unlock();
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { BackHandler.exitApp(); return true; });
    return () => sub.remove();
  }, [locked]);
  return (
    <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.bg }}>
      {locked ? (
        <Screen footer={<Button title="Unlock" onPress={retry} />}>
          <View style={{ flex: 1, justifyContent: 'center', gap: 10 }}>
            <LockSimple size={34} color={c.ink} />
            <T kind="h1" style={{ marginTop: 8 }}>Year is locked</T>
            <T soft>Use your fingerprint or your phone’s PIN.</T>
          </View>
        </Screen>
      ) : null}
    </View>
  );
}

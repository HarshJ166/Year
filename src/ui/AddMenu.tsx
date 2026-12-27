import { useState } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { CheckSquare, NotePencil, Plus, Receipt, UploadSimple, X, type Icon } from 'phosphor-react-native';
import { useLock } from '../lock.ts';
import { pickScreenshot } from '../receipt.ts';
import { useTheme } from '../theme.ts';
import { T } from './index.tsx';

const ACTIONS: [title: string, icon: Icon, go: () => void][] = [
  ['Add a to-do or note', CheckSquare, () => router.push('/add')],
  ['Write in journal', NotePencil, () => router.navigate('/journal')],
  ['Add an expense', Receipt, () => router.push('/spend')],
  ['Upload a payment screenshot', UploadSimple, () => pickScreenshot((path) => router.push(path))],
];

/** The floating button above the tab bar, and the short list it opens. */
export function AddMenu({ bottom }: { bottom: number }) {
  const c = useTheme(), unlocked = useLock() === 'open', { width } = useWindowDimensions(), [open, setOpen] = useState(false), close = () => setOpen(false);
  const place = { position: 'absolute', bottom: bottom + 16, right: Math.max(20, (width - 480) / 2 + 20) } as const;
  const button = (label: string, Icon: Icon, press: () => void) => (
    <Pressable role="button" aria-label={label} aria-expanded={open} onPress={press} style={({ pressed }) => ({
      width: 58, height: 58, borderRadius: 18, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1,
      boxShadow: '0 4px 14px rgba(28, 29, 32, 0.22)',
    })}>
      <Icon size={25} color={c.onAccent} />
    </Pressable>
  );
  return (
    <>
      <View style={place}>{button('Add', Plus, () => setOpen(true))}</View>
      <Modal visible={open && unlocked} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
        <Pressable aria-hidden tabIndex={-1} onPress={close} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(28, 29, 32, 0.6)' }} />
        <View style={[place, { alignItems: 'flex-end', gap: 10 }]}>
          {ACTIONS.map(([title, Icon, go]) => (
            <Pressable key={title} role="button" onPress={() => { close(); go(); }} style={({ pressed }) => ({
              flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50, paddingLeft: 18, paddingRight: 17, borderRadius: 14, borderWidth: 1, borderColor: c.edge, backgroundColor: pressed ? c.line : c.surface,
            })}>
              <T kind="strong">{title}</T>
              <Icon size={22} color={c.ink} />
            </Pressable>
          ))}
          <View style={{ marginTop: 6 }}>{button('Close', X, close)}</View>
        </View>
      </Modal>
    </>
  );
}

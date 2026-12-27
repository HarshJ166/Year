import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, Tabs, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarDots, CheckCircle, Notebook, UserCircle, Wallet, type Icon } from 'phosphor-react-native';
import { font, useTheme } from '../../theme.ts';
import { T } from '../../ui';
import { AddMenu } from '../../ui/AddMenu.tsx';

const TABS: [name: string, title: string, icon: Icon][] = [['index', 'Today', CheckCircle], ['habits', 'Habits', CalendarDots], ['money', 'Money', Wallet], ['journal', 'Journal', Notebook], ['profile', 'Profile', UserCircle]];

export default function TabsLayout() {
  const c = useTheme(), { bottom } = useSafeAreaInsets(), path = usePathname(), [bar, setBar] = useState(71 + bottom);
  return (
    <View style={{ flex: 1 }}>
      <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }} tabBar={({ state }) => (
        <View onLayout={(e) => setBar(e.nativeEvent.layout.height)} style={{ backgroundColor: c.bg, borderTopWidth: 1, borderColor: c.line }}>
          <View role="tablist" style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10 + bottom, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
            {TABS.map(([name, title, Icon]) => {
              const on = state.routes[state.index].name === name;
              return (
                <Pressable key={name} role="tab" aria-selected={on} onPress={() => router.navigate(name === 'index' ? '/' : `/${name}` as Href)}
                  style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                  <Icon size={23} color={on ? c.ink : c.soft} weight={on ? 'fill' : 'regular'} />
                  <T kind="tiny" maxFontSizeMultiplier={1.2} style={{ fontSize: 12, lineHeight: 15, color: on ? c.ink : c.soft, fontFamily: font[on ? 500 : 400] }}>{title}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}>
        {TABS.map(([name, title]) => <Tabs.Screen key={name} name={name} options={{ title }} />)}
      </Tabs>
      {/* Not over the journal, where it would cover what you are writing. */}
      {path === '/journal' ? null : <AddMenu bottom={bar} />}
    </View>
  );
}

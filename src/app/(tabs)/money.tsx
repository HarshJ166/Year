import { View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { ListBullets, SlidersHorizontal } from 'phosphor-react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { setSetting, setting, useStore } from '../../db.ts';
import { MONTHS, dateOf } from '../../lib/days.ts';
import { monthSummary, rupees } from '../../lib/money.ts';
import { accounts, categories, nameOf, spends } from '../../moneyStore.ts';
import { font, useTheme } from '../../theme.ts';
import { Button, IconButton, Screen, T, grow, useToday } from '../../ui';

/** Leaves room for the floating add button. */
const beside = { paddingRight: 66 };
const whole = (paise: number) => rupees(Math.floor(paise / 100) * 100);

/** Spending so far as a line, against the dotted line of an even pace. */
function Chart({ running, limit, length, label }: { running: number[]; limit: number; length: number; label: string }) {
  const c = useTheme(), top = Math.max(limit, ...running, 1);
  const x = (day: number) => 1 + (340 * day) / length, y = (v: number) => 114 - (106 * Math.max(0, v)) / top, n = running.length;
  return (
    <View role="img" aria-label={label} style={{ width: '100%', aspectRatio: 342 / 120, marginTop: 20, marginBottom: 6 }}>
      <Svg width="100%" height="100%" viewBox="-6 0 354 120">
        <Line x1={1} y1={114} x2={341} y2={y(limit)} stroke={c.edge} strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" />
        <Polyline points={[0, ...running].map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={c.ink} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={x(n)} cy={y(running[n - 1])} r={6} fill={c.accent} stroke={c.todayRing === c.accent ? c.bg : c.ink} strokeWidth={1.5} />
      </Svg>
    </View>
  );
}

export default function Money() {
  useStore();
  const c = useTheme(), today = useToday(dateOf), { width } = useWindowDimensions(), m = monthSummary(spends(), categories(), today);
  const month = MONTHS[+today.slice(5, 7) - 1], daysLeft = m.length - +today.slice(8), over = m.left < 0, set = m.limit > 0;
  const shown = m.byCategory.filter((x) => !x.gone || x.spent), daily = shown.filter((x) => !x.fixed), bills = shown.filter((x) => x.fixed && (x.limit || x.spent));
  const worst = [...daily].sort((a, b) => b.spent - b.limit - (a.spent - a.limit))[0];
  const big = !set ? rupees(m.spent) : over ? rupees(-m.left) : whole(m.perDay);
  const text = !set ? `spent in ${month} so far.\nSet a budget to see what you can spend each day.`
    : over ? `over budget, ${daysLeft ? `with ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left` : 'on the last day'}.\nMost of it is from ${worst.name}.`
    : `${daysLeft ? 'a day keeps you within budget.' : 'left for today.'}\nYou have averaged ${rupees(Math.round(m.average / 100) * 100)} so far.`;
  const keep = `budget.keep.${today.slice(0, 7)}`;
  return (
    <Screen tab footer={
      !set ? <View style={beside}><Button title="Set a budget" onPress={() => router.push('/budget')} /></View>
      : over && setting(keep) !== '1' ? (
        <View style={beside}>
          <Button title="Change the budget" onPress={() => router.push('/budget')} />
          <Button quiet title="Keep it as it is" onPress={() => setSetting(keep, '1')} />
        </View>
      ) : undefined
    }>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: -4, marginRight: -11, marginBottom: 2 }}>
        <T kind="strong" role="heading" style={{ flex: 1 }}>{set ? `${month} budget` : month}</T>
        <IconButton label="All spending" onPress={() => router.push('/spending')}><ListBullets size={22} color={c.ink} /></IconButton>
        <IconButton label="Budget and accounts" onPress={() => router.push('/budget')}><SlidersHorizontal size={22} color={c.ink} /></IconButton>
      </View>
      <T kind="big" numberOfLines={1} style={{ fontSize: Math.min(82, (Math.min(width, 480) - 48) / (big.length * 0.62)) }}>{big}</T>
      <T soft style={{ marginTop: 6 }}>{text}</T>
      {set ? (
        <>
          <Chart running={m.running} limit={m.limit} length={m.length} label={`${rupees(m.spent)} spent of ${rupees(m.limit)} by day ${m.running.length} of ${m.length}`} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T kind="tiny" soft>1 {month}</T>
            {over ? null : <T kind="tiny" soft>{rupees(m.left)} left</T>}
            <T kind="tiny" soft>{m.length} {month}</T>
          </View>
        </>
      ) : null}

      <T kind="label" soft style={{ marginTop: 20 }}>Daily spending</T>
      {daily.map((x) => {
        const part = x.limit ? x.spent / x.limit : 0, bad = x.limit > 0 && x.spent > x.limit;
        return (
          <View key={x.id} style={{ minHeight: 44, paddingVertical: 5, justifyContent: 'center', gap: 7 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
              <T style={grow}>{x.name}</T>
              <T kind="small" soft={!bad} style={bad && { fontFamily: font[600] }}>{x.limit ? `${rupees(Math.abs(x.limit - x.spent))} ${bad ? 'over' : 'left'}` : `${rupees(x.spent)} spent`}</T>
            </View>
            {x.limit ? (
              <View style={{ height: bad ? 5 : 3, borderRadius: 3, backgroundColor: c.line, overflow: 'hidden' }}>
                <View style={{ width: `${Math.min(100, Math.max(0, part * 100))}%`, height: '100%', borderRadius: 3, backgroundColor: part >= 0.8 ? c.ink : c.edge }} />
              </View>
            ) : null}
          </View>
        );
      })}
      {bills.map((x, i) => (
        <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 50, marginTop: i ? 0 : 12, borderTopWidth: i ? 0 : 1, borderBottomWidth: 1, borderColor: c.line }}>
          <T style={grow}>{x.name}</T>
          <T kind="small" soft={!x.limit || x.spent <= x.limit}>{x.limit ? `${rupees(x.spent)} of ${rupees(x.limit)} paid` : `${rupees(x.spent)} paid`}</T>
        </View>
      ))}
      {m.accounts.length ? (
        <>
          <T kind="label" soft style={{ marginTop: 16, marginBottom: 6 }}>Spent from each account</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 20, rowGap: 10 }}>
            {m.accounts.map(([id, n]) => <View key={id} style={{ maxWidth: '100%' }}><T>{rupees(n)}</T><T kind="tiny" soft>{nameOf(accounts(), id)}</T></View>)}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

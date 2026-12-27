'use no memo';
import { PixelRatio } from 'react-native';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { activeHabits, habits, marks } from '../habitStore.ts';
import { dayOf, dayOfYear, yearLength } from '../lib/days.ts';
import { dotsSvg } from '../lib/dots.ts';
import { markKey, todayList, yearDots } from '../lib/habits.ts';
import { dark as c } from '../theme.ts';

const text = { fontFamily: 'Parkinsans_400Regular', color: c.soft as `#${string}`, fontSize: 12 } as const;
const hex = (x: string) => x as `#${string}`;

export function YearWidget({ width, height }: { width: number; height: number }) {
  const today = dayOf(new Date()), m = marks(), n = dayOfYear(today), left = yearLength(+today.slice(0, 4)) - n;
  const grid = dotsSvg(yearDots(habits(), m, today), c, { cols: 25, size: 9, gapX: 4.6, gapY: 4 });
  const { list, left: open } = todayList(activeHabits(today), m, today);
  const next = list.filter((h) => h.ask === 'night').slice(0, 6);
  const rows = [next.slice(0, 3), next.slice(3)].filter((r) => r.length);
  const header = 60 * PixelRatio.getFontScale(), spare = height - 36 - header;
  if (spare < rows.length * 56) rows.length = Math.min(rows.length, 1);
  // The buttons matter most, so the grid takes whatever height they and the header leave.
  const gridH = Math.min((Math.max(120, width - 36) * grid.height) / grid.width, spare - rows.length * 56 - 12);
  return (
    <FlexWidget clickAction="OPEN_APP" accessibilityLabel={`Day ${n} of the year, ${left} to go`}
      style={{ width: 'match_parent', height: 'match_parent', backgroundColor: hex(c.bg), borderRadius: 24, padding: 18, justifyContent: 'space-between' }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <TextWidget text={String(n)} style={{ fontFamily: 'Parkinsans_600SemiBold', fontSize: 40, color: hex(c.ink) }} />
        <TextWidget text={open ? `${left} days to go, ${open} left today` : `${left} days to go`} style={{ ...text, fontSize: 13 }} />
      </FlexWidget>
      {gridH >= 50 ? <SvgWidget svg={grid.svg} style={{ width: Math.round((gridH * grid.width) / grid.height), height: Math.round(gridH) }} /> : null}
      <FlexWidget style={{ width: 'match_parent', flexGap: 8 }}>
        {rows.map((row, i) => (
          <FlexWidget key={i} style={{ width: 'match_parent', flexDirection: 'row', flexGap: 8 }}>
            {row.map((h) => {
              const on = m.get(markKey(h.id, today)) === 'kept';
              return (
                <FlexWidget key={h.id} clickAction="TOGGLE" clickActionData={{ habit: h.id, day: today }}
                  accessibilityLabel={`${h.name}, ${on ? 'done' : 'not done'}`}
                  style={{ flex: 1, height: 48, borderRadius: 14, borderWidth: 1, borderColor: hex(on ? c.ink : c.edge), backgroundColor: hex(on ? c.ink : c.bg), alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
                  <TextWidget text={h.name} maxLines={2} truncate="END" style={{ ...text, textAlign: 'center', color: hex(on ? c.onInk : c.ink) }} />
                </FlexWidget>
              );
            })}
          </FlexWidget>
        ))}
      </FlexWidget>
    </FlexWidget>
  );
}

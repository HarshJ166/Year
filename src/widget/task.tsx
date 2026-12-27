import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { reload } from '../db.ts';
import { mark, marks } from '../habitStore.ts';
import { dayOf } from '../lib/days.ts';
import { markKey } from '../lib/habits.ts';
import { YearWidget } from './YearWidget.tsx';

/** Runs in the background, including when the app is closed. */
export async function widgetTask({ widgetAction, widgetInfo, clickAction, clickActionData, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED') return;
  reload();
  if (widgetAction === 'WIDGET_CLICK' && clickAction === 'TOGGLE') {
    const { habit, day } = clickActionData as { habit: string; day: string };
    // A widget drawn before 4 AM may still show yesterday: redraw it rather than mark the wrong day.
    if (day === dayOf(new Date())) mark(habit, day, marks().get(markKey(habit, day)) === 'kept' ? null : 'kept');
  }
  renderWidget(<YearWidget width={widgetInfo.width} height={widgetInfo.height} />);
}

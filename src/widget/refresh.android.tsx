import { requestWidgetUpdate } from 'react-native-android-widget';
import { YearWidget } from './YearWidget.tsx';

export function refreshWidget() {
  requestWidgetUpdate({ widgetName: 'Year', renderWidget: ({ width, height }) => <YearWidget width={width} height={height} /> }).catch(console.warn);
}
